<!--
@component
One named pin in `Board.Pin`'s list: its level with Read, High and Low, its duty cycle, and its
frequency. The level is the last one written or read, never polled, since a read turns the pin
into an input. The duty cycle and frequency poll at the list's rate. Level reads and every write
share the pin's conflict group with SetGpio, SetPwm, and SetPwmFrequency. Status text goes to
`onstatuschange` and every error to the enclosing section's indicator.
-->
<script
	module
	lang="ts"
>
	const DUTY_MESSAGE = 'Enter a duty cycle from 0 to 100.'
	const CONTROL_SELECTOR = 'input, [role="slider"]'
	// Keys a focused range steps by. A step sends on the key's release, never per repeat.
	const rangeStepKeys = new Set([
		'ArrowUp',
		'ArrowDown',
		'ArrowLeft',
		'ArrowRight',
		'Home',
		'End',
		'PageUp',
		'PageDown',
	])
</script>

<script lang="ts">
	import type { Attachment } from 'svelte/attachments'

	import { NumberField, Slider } from '@viamrobotics/prime-controls'
	import { StatusDot } from '@viamrobotics/prime-ui'
	import { BoardClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { useReportedError } from '#lib/components/MediaFrame/useReportedError.svelte.js'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { untrack } from 'svelte'
	import { on } from 'svelte/events'

	import type { BoardNameEntryProps } from './board-name-entry-props'
	import type { PollOptions } from './board-poll-options'

	import { MISSING_VALUE } from '../../missing-value'
	import { PERCENT } from '../../percent'
	import { useBoardState } from './board-state'
	import BoardNamedEntry from './BoardNamedEntry.svelte'
	import { PIN_BUSY_REASON } from './pin-held-back-reason'
	import { retryKeepingFocus } from './retry-keeping-focus'

	type InputTargetEvent = Event & { target: HTMLInputElement }

	const {
		partID,
		resourceName,
		name,
		refetchInterval,
		polledQueries,
		onremove,
		onstatuschange,
	}: BoardNameEntryProps = $props()

	const id = $props.id()
	const levelLabelId = `${id}-level`
	const dutyReasonId = `${id}-duty-reason`

	const client = createResourceClient(
		BoardClient,
		() => partID,
		() => resourceName
	)

	// Not a polled query: on a Linux board GetGPIO reopens the line as an input, which ends a drive.
	const readLevelMutation = createResourceMutation(client, 'getGPIO')
	const setLevelMutation = createResourceMutation(client, 'setGPIO')
	const setDutyMutation = createResourceMutation(client, 'setPWM')
	const setFrequencyMutation = createResourceMutation(client, 'setPWMFrequency')

	// Level, duty cycle, and frequency writes join the pin's conflict group, so only one is in flight.
	const { pinGuard } = untrack(() => useBoardState(partID, resourceName))

	let isDutyFocused = false
	let isDutyEdited = false
	let isDutyKeyStepping = false
	let isFrequencyEdited = false
	let isFrequencyFocused = false

	// The slider's range and readout both bubble their pointer, key, focus, and change events here.
	const dutyGestures: Attachment<HTMLElement> = (node) => {
		function stopDragging() {
			if (!isDutyDragging) return
			isDutyDragging = false
			releaseDutyHold()
		}

		const offs = [
			on(node, 'pointerdown', (event) => {
				if (!isRangeEvent(event) || isDutyDisabled) return
				holdDuty()
				isDutyDragging = true
			}),
			on(window, 'pointerup', stopDragging),
			on(window, 'pointercancel', stopDragging),
			// A pointer release fires the range's change. A keyboard step fires one per repeat, so it waits for keyup.
			on(node, 'change', (event) => {
				if (isReadoutEvent(event)) {
					// A stepper press, or typing that commits, sends as the Enter key does.
					if (isDutyEdited) void sendDuty(dutyShown)
					return
				}

				if (!isRangeEvent(event) || isDutyKeyStepping) return
				isDutyDragging = false
				void sendDuty(dutyShown)
			}),
			on(node, 'keydown', (event) => {
				if (isRangeEvent(event) && rangeStepKeys.has(event.key)) {
					holdDuty()
					isDutyKeyStepping = true
					return
				}

				if (isReadoutEvent(event) && event.key === 'Enter' && isDutyEdited) {
					void sendDuty(dutyShown)
				}
			}),
			on(node, 'keyup', (event) => {
				if (!isRangeEvent(event) || !rangeStepKeys.has(event.key) || !isDutyKeyStepping) return
				isDutyKeyStepping = false
				if (isDutyEdited) void sendDuty(dutyShown)
			}),
			on(node, 'focusin', () => {
				holdDuty()
				isDutyFocused = true
			}),
			on(node, 'focusout', (event) => {
				if (event.relatedTarget instanceof Node && node.contains(event.relatedTarget)) return
				isDutyFocused = false
				isDutyKeyStepping = false
				if (isReadoutEvent(event) && isDutyEdited) {
					void sendDuty(dutyShown)
					return
				}

				releaseDutyHold()
			}),
		]

		return () => {
			for (const off of offs) off()
		}
	}

	// A failed read stops its own poll. Retry starts it again once a read succeeds.
	let isDutyPolling = $state(true)
	let isFrequencyPolling = $state(true)
	let dutySlot = $state<HTMLDivElement>()
	let frequencySlot = $state<HTMLDivElement>()

	// Such as "11 high", while its write is in flight.
	let sendingText = $state('')
	// The action that failed last, such as "Set 11 high", until the next action starts.
	let failedAction = $state('')

	// The level last written or read. Unknown until one of them succeeds, and after one fails.
	let level = $state<boolean | undefined>()
	let isReadingLevel = $state(false)

	// Duty cycle. The shown value is held while the range or readout is focused, dragged, or edited,
	// then the value in flight, then the board's.
	let dutyHeld = $state<number | undefined>()
	let dutyInFlight = $state<number | undefined>()
	let isDutyDragging = $state(false)
	let isDutyOutOfRange = $state(false)

	// Frequency. Held while focused or edited, then the value in flight, then the board's.
	let isFrequencyHeld = $state(false)
	let frequencyDraft = $state<number | undefined>()
	let frequencyInFlight = $state<number | undefined>()

	const dutyQuery = createResourceQuery(client, 'getPWM', pinArgs, () => pollEvery(isDutyPolling))
	const frequencyQuery = createResourceQuery(client, 'getPWMFrequency', pinArgs, () =>
		pollEvery(isFrequencyPolling)
	)

	const guard = $derived(pinGuard(name))
	const busyReason = $derived(guard.isBusy ? PIN_BUSY_REASON : undefined)
	const levelText = $derived(level ? 'High' : 'Low')

	const polledDuty = $derived(
		dutyQuery.data === undefined ? undefined : Math.round(dutyQuery.data * PERCENT)
	)

	const dutyShown = $derived(dutyHeld ?? dutyInFlight ?? polledDuty ?? 0)
	// Another write holds the group. The duty cycle's own send keeps it enabled, so focus stays on it.
	const isDutyDisabled = $derived(guard.isBusy && dutyInFlight === undefined)

	const polledFrequency = $derived(frequencyQuery.data)
	const frequencyShown = $derived.by(() => {
		if (isFrequencyHeld) return frequencyDraft
		return frequencyInFlight ?? polledFrequency
	})

	// The board takes whole hertz, a uint64.
	const isFrequencyValid = $derived(
		frequencyShown !== undefined && Number.isInteger(frequencyShown) && frequencyShown >= 0
	)

	const isFrequencyFieldDisabled = $derived(guard.isBusy && frequencyInFlight === undefined)
	const frequencyBlockedReason = $derived(
		isFrequencyValid ? busyReason : 'Enter a whole number of hertz.'
	)

	const isAnyReadStopped = $derived(dutyQuery.isError || frequencyQuery.isError)

	const status = $derived(statusFor())
	// Split so the row reports only on a change: each report makes it the list's latest.
	const statusText = $derived(status.text)
	const isStatusFailure = $derived(status.isFailure)

	$effect(() => polledQueries.register(name, () => [dutyQuery, frequencyQuery]))

	useReportedError(() => readLevelMutation.error)
	useReportedError(() => dutyQuery.error)
	useReportedError(() => frequencyQuery.error)
	useReportedError(() => setLevelMutation.error)
	useReportedError(() => setDutyMutation.error)
	useReportedError(() => setFrequencyMutation.error)

	$effect(() => {
		if (dutyQuery.isError) isDutyPolling = false
	})

	$effect(() => {
		if (frequencyQuery.isError) isFrequencyPolling = false
	})

	$effect(() => {
		onstatuschange(statusText, isStatusFailure)
	})

	function controlIn(slot: HTMLDivElement | undefined) {
		return slot?.querySelector<HTMLElement>(CONTROL_SELECTOR)
	}

	function pollEvery(isPolling: boolean): PollOptions {
		return {
			refetchInterval: isPolling ? refetchInterval.current : false,
		}
	}

	function pinArgs(): [pin: string] {
		return [name]
	}

	async function retryDuty() {
		const result = await dutyQuery.refetch()
		if (result.isSuccess) isDutyPolling = true
	}

	async function retryFrequency() {
		const result = await frequencyQuery.refetch()
		if (result.isSuccess) isFrequencyPolling = true
	}

	async function sendLevel(isHigh: boolean) {
		const outcome = guard.run(() => {
			failedAction = ''
			sendingText = `${name} ${isHigh ? 'high' : 'low'}`
			return setLevelMutation.mutateAsync([name, isHigh])
		})

		if (outcome === undefined) return
		const result = await outcome
		sendingText = ''
		if (result === 'failed') failedAction = `Set ${name} ${isHigh ? 'high' : 'low'}`
		level = result === 'succeeded' ? isHigh : undefined
	}

	async function readLevel() {
		let levelRead: boolean | undefined
		const outcome = guard.run(async () => {
			failedAction = ''
			isReadingLevel = true
			levelRead = await readLevelMutation.mutateAsync([name])
		})

		if (outcome === undefined) return
		const result = await outcome
		isReadingLevel = false
		if (result === 'failed') failedAction = `Read ${name} level`
		level = result === 'succeeded' ? levelRead : undefined
	}

	// A typed value outside 0 to 100 is held at the nearest end, and the field says so until it sends.
	function setDutyShown(percent: number) {
		isDutyOutOfRange = percent < 0 || percent > PERCENT
		dutyHeld = Math.min(PERCENT, Math.max(0, percent))
		isDutyEdited = true
	}

	function holdDuty() {
		dutyHeld ??= dutyShown
	}

	function releaseDutyHold() {
		if (isDutyFocused || isDutyDragging || isDutyEdited || dutyInFlight !== undefined) return
		dutyHeld = undefined
	}

	async function sendDuty(percent: number) {
		isDutyEdited = false
		isDutyOutOfRange = false
		const outcome = guard.run(() => {
			failedAction = ''
			sendingText = `${name} duty cycle ${percent}%`
			dutyInFlight = percent
			return setDutyMutation.mutateAsync([name, percent / PERCENT])
		})

		if (outcome === undefined) {
			// Dropped: another write holds the group, so the shown value returns to the board's.
			dutyHeld = undefined
			return
		}

		const result = await outcome
		sendingText = ''
		if (result === 'failed') failedAction = `Set ${name} duty cycle`
		await dutyQuery.refetch()
		dutyInFlight = undefined
		// A failed send returns the shown value to the board's, even while focused.
		if (result === 'failed') dutyHeld = undefined
		releaseDutyHold()
	}

	function isRangeEvent(event: Event): event is InputTargetEvent {
		return event.target instanceof HTMLInputElement && event.target.type === 'range'
	}

	function isReadoutEvent(event: Event): event is InputTargetEvent {
		return event.target instanceof HTMLInputElement && event.target.type === 'number'
	}

	function setFrequencyShown(frequencyHz: number | undefined) {
		isFrequencyHeld = true
		frequencyDraft = frequencyHz
		isFrequencyEdited = true
	}

	function holdFrequency() {
		if (isFrequencyHeld) return
		frequencyDraft = frequencyShown
		isFrequencyHeld = true
	}

	function releaseFrequencyHold() {
		if (isFrequencyFocused || isFrequencyEdited || frequencyInFlight !== undefined) return
		isFrequencyHeld = false
	}

	async function sendFrequency() {
		const frequencyHz = frequencyShown
		if (frequencyHz === undefined || frequencyBlockedReason !== undefined) return
		const outcome = guard.run(() => {
			failedAction = ''
			sendingText = `${name} frequency ${frequencyHz} Hz`
			frequencyInFlight = frequencyHz
			return setFrequencyMutation.mutateAsync([name, frequencyHz])
		})

		if (outcome === undefined) return
		isFrequencyEdited = false
		const result = await outcome
		sendingText = ''
		if (result === 'failed') failedAction = `Set ${name} frequency`
		await frequencyQuery.refetch()
		frequencyInFlight = undefined
		releaseFrequencyHold()
	}

	function onFrequencyKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter') void sendFrequency()
	}

	function onFrequencyFocus() {
		holdFrequency()
		isFrequencyFocused = true
	}

	function onFrequencyBlur() {
		isFrequencyFocused = false
		releaseFrequencyHold()
	}

	function statusFor() {
		if (guard.isBusy && sendingText !== '') return neutralStatus(`Sending ${sendingText}.`)
		if (isReadingLevel) return neutralStatus(`Reading ${name} level.`)
		if (isDutyDragging) return neutralStatus(`Release to send ${name} duty cycle ${dutyShown}%`)
		if (guard.isBusy) return neutralStatus(PIN_BUSY_REASON)
		if (failedAction !== '') return failureStatus(`${failedAction} failed`)
		if (isAnyReadStopped) return failureStatus(`${name} is not polling`)
		return neutralStatus('')
	}

	function neutralStatus(text: string) {
		return { text, isFailure: false }
	}

	function failureStatus(text: string) {
		return { text, isFailure: true }
	}
</script>

{#snippet retryButton(
	label: string,
	onRetry: () => Promise<void>,
	slot: () => HTMLDivElement | undefined
)}
	<button
		aria-label={`Retry ${label} of pin ${name}`}
		class="button button-dark button-compact"
		type="button"
		onclick={(event) => retryKeepingFocus(event.currentTarget, onRetry, () => controlIn(slot()))}
	>
		Retry
	</button>
{/snippet}

{#snippet stoppedReadout(
	label: string,
	onRetry: () => Promise<void>,
	slot: () => HTMLDivElement | undefined
)}
	<ReadoutRow
		{label}
		value={undefined}
	>
		{@render retryButton(label.toLowerCase(), onRetry, slot)}
	</ReadoutRow>
{/snippet}

<BoardNamedEntry
	{name}
	removeLabel={`Remove pin ${name}`}
	{onremove}
>
	<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
		<div class="flex min-w-19 flex-1 items-center gap-1">
			<span
				id={levelLabelId}
				class="text-subtle-1 shrink-0 text-xs"
			>
				Level
			</span>
			<output
				aria-labelledby={levelLabelId}
				class="readout font-roboto-mono"
			>
				<span class="readout-value inline-flex items-center gap-2">
					{#if level === undefined}
						{MISSING_VALUE}
					{:else}
						<StatusDot
							label={`Level of pin ${name}`}
							state={level ? 'success' : 'disabled'}
						/>
						{levelText}
					{/if}
				</span>
			</output>
		</div>
		<div
			aria-label={`Level of pin ${name}`}
			class="flex items-center gap-1"
			role="group"
		>
			<HeldBack reason={busyReason}>
				{#snippet children(heldBack)}
					<button
						aria-label={`Read level of pin ${name}`}
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={readLevel}
					>
						Read
					</button>
				{/snippet}
			</HeldBack>
			<HeldBack reason={busyReason}>
				{#snippet children(heldBack)}
					<button
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={() => sendLevel(true)}
					>
						High
					</button>
				{/snippet}
			</HeldBack>
			<HeldBack reason={busyReason}>
				{#snippet children(heldBack)}
					<button
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={() => sendLevel(false)}
					>
						Low
					</button>
				{/snippet}
			</HeldBack>
		</div>
	</div>

	<div bind:this={dutySlot}>
		{#if dutyQuery.isError}
			{@render stoppedReadout('Duty cycle', retryDuty, () => dutySlot)}
		{:else}
			<div {@attach dutyGestures}>
				<FieldMessage
					message={isDutyOutOfRange ? DUTY_MESSAGE : undefined}
					state={isDutyOutOfRange ? 'error' : undefined}
				>
					{#snippet children(field)}
						<Slider
							bind:value={() => dutyShown, setDutyShown}
							label="Duty cycle"
							suffix="%"
							min={0}
							max={PERCENT}
							step={1}
							state={isDutyOutOfRange ? 'error' : undefined}
							aria-disabled={isDutyDisabled ? true : undefined}
							aria-describedby={isDutyDisabled ? dutyReasonId : field['aria-describedby']}
						/>
					{/snippet}
				</FieldMessage>
				{#if isDutyDisabled}
					<span
						id={dutyReasonId}
						class="sr-only"
					>
						{PIN_BUSY_REASON}
					</span>
				{/if}
			</div>
		{/if}
	</div>

	<div bind:this={frequencySlot}>
		{#if frequencyQuery.isError}
			{@render stoppedReadout('Frequency', retryFrequency, () => frequencySlot)}
		{:else}
			<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
				<NumberField
					bind:value={() => frequencyShown, setFrequencyShown}
					label="Frequency"
					class="min-w-40 flex-1"
					suffix="Hz"
					min={0}
					step={1}
					state={isFrequencyValid ? undefined : 'error'}
					readonly={isFrequencyFieldDisabled}
					clearable
					onkeydown={onFrequencyKeydown}
					onfocus={onFrequencyFocus}
					onblur={onFrequencyBlur}
				/>
				<HeldBack reason={frequencyBlockedReason}>
					{#snippet children(heldBack)}
						<button
							aria-label={`Set frequency of pin ${name}`}
							class="button button-dark button-compact"
							type="button"
							{...heldBack}
							onclick={sendFrequency}
						>
							Set
						</button>
					{/snippet}
				</HeldBack>
			</div>
		{/if}
	</div>
</BoardNamedEntry>
