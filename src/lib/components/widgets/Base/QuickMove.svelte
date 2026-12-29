<script lang="ts">
	import type { Vector3 } from '@viamrobotics/sdk'

	import { Slider } from '@viamrobotics/prime-controls'
	import { clickOutside, Icon } from '@viamrobotics/prime-ui'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { pressAndHold } from '#lib/components/press-and-hold.js'

	import { BASE_BUSY_REASON } from './base-state'
	import { createKeyboardCapture } from './keyboard-capture.svelte'
	import {
		ARROW_KEY_PREFIX,
		DEFAULT_POWER_FRACTION,
		DIRECTIONS,
		DRIVE_BUTTONS,
		type DriveDirection,
		MAX_POWER_FRACTION,
		MIN_POWER_FRACTION,
		NOT_CONNECTED_REASON,
		type Notice,
		POWER_STEP,
		SECOND_STOP_DELAY_MS,
		ZERO_VECTOR,
	} from './quick-move'
	import { useRangeDraft } from './useRangeDraft'

	interface Props {
		/** While false, keyboard capture is released and cannot hold, and the pads start no hold. @default true */
		isConnected?: boolean
		/**
		 * While true, another control is moving the base. The pads read disabled, and neither a pad
		 * nor a captured key starts a hold. A hold already down keeps its release. @default false
		 */
		isDriveBlocked?: boolean
		/**
		 * Sent at once on every press, release, and key change, with no guard or queue. Every returned
		 * promise is caught here, so its error reaches the host only through the mutation it reports to.
		 */
		setPower: (linear: Vector3, angular: Vector3) => Promise<unknown>
		/**
		 * Sent once when keyboard capture ends while a drive key is held, since that key's release
		 * never arrives, and once when the zero sent on an emptied hold fails. Without it, a lost
		 * capture sends a zero power instead.
		 */
		stop?: () => void
	}

	const { setPower, stop, isConnected = true, isDriveBlocked = false }: Props = $props()

	const directionByKey = new Map<string, DriveDirection>([
		['w', 'forward'],
		['arrowup', 'forward'],
		['a', 'left'],
		['arrowleft', 'left'],
		['s', 'backward'],
		['arrowdown', 'backward'],
		['d', 'right'],
		['arrowright', 'right'],
	])

	const nonTextInputTypes = new Set([
		'button',
		'checkbox',
		'color',
		'file',
		'hidden',
		'image',
		'radio',
		'range',
		'reset',
		'submit',
	])

	// Two quick moves can share a page, so ids are per instance.
	const instanceId = $props.id()
	const holdHintId = `${instanceId}-hold-hint`

	let wasTextFieldFocusedAtTogglePress = false

	let secondStopTimeoutId: ReturnType<typeof setTimeout> | undefined

	const capture = createKeyboardCapture(releaseHeldKeys)

	// Typing in the readout is unclamped, so the power stored is clamped and a typed overshoot is flagged.
	const powerDraft = useRangeDraft({ min: MIN_POWER_FRACTION, max: MAX_POWER_FRACTION })

	let powerFraction = $state(DEFAULT_POWER_FRACTION)

	// One held set with two writers: a pointer or Space hold on a pad button, and a captured key.
	const heldByPointer = $state<Record<DriveDirection, boolean>>({
		forward: false,
		left: false,
		backward: false,
		right: false,
	})

	const heldByKey = $state<Record<DriveDirection, boolean>>({
		forward: false,
		left: false,
		backward: false,
		right: false,
	})

	let notice = $state<Notice | null>(null)

	const canStartHold = $derived(isConnected && !isDriveBlocked)

	const driveHeldBackReason = $derived.by(() => {
		if (!isConnected) return NOT_CONNECTED_REASON
		if (isDriveBlocked) return BASE_BUSY_REASON
		return undefined
	})

	const keyboardHeldBackReason = $derived(isConnected ? undefined : NOT_CONNECTED_REASON)

	const isPowerOutOfRange = $derived(powerDraft.isOutOfRange(0))

	// A pad is described by its hold hint, and by the reason while it is held back.
	function padDescription(reasonId: string | undefined) {
		return reasonId === undefined ? holdHintId : `${reasonId} ${holdHintId}`
	}

	function isHeld(direction: DriveDirection) {
		return heldByPointer[direction] || heldByKey[direction]
	}

	function isAnyHeld() {
		return DIRECTIONS.some((direction) => isHeld(direction))
	}

	function isAnyKeyHeld() {
		return DIRECTIONS.some((direction) => heldByKey[direction])
	}

	function heldSign(direction: DriveDirection) {
		return isHeld(direction) ? 1 : 0
	}

	// A held button draws `button-dark`, so its keycap inherits that fill's text color for contrast.
	function keycapColorClass(direction: DriveDirection) {
		if (isHeld(direction)) {
			return undefined
		}

		if (capture.isCaptured) {
			return 'text-default'
		}

		return 'text-subtle-2'
	}

	// The mutation already reports a failed call to the section, so the rejection needs no handler here.
	function ignoreRejection() {
		return undefined
	}

	function sendZero() {
		clearTimeout(secondStopTimeoutId)
		let isStopSentOnFailure = false
		function stopOnFailure() {
			if (isStopSentOnFailure || isAnyHeld()) {
				return
			}

			isStopSentOnFailure = true
			stop?.()
		}

		setPower(ZERO_VECTOR, ZERO_VECTOR).catch(stopOnFailure)
		secondStopTimeoutId = setTimeout(() => {
			setPower(ZERO_VECTOR, ZERO_VECTOR).catch(stopOnFailure)
		}, SECOND_STOP_DELAY_MS)
	}

	function driveFromHeld() {
		if (!isAnyHeld()) {
			sendZero()
			return
		}

		clearTimeout(secondStopTimeoutId)
		const linear = (heldSign('forward') - heldSign('backward')) * powerFraction
		const angular = (heldSign('left') - heldSign('right')) * powerFraction
		setPower({ x: 0, y: linear, z: 0 }, { x: 0, y: 0, z: angular }).catch(ignoreRejection)
	}

	function releaseHeldKeys() {
		if (!isAnyKeyHeld()) {
			return
		}

		for (const direction of DIRECTIONS) {
			heldByKey[direction] = false
		}

		// A pad still held by a pointer keeps driving, at the power the pads alone ask for.
		if (isAnyHeld()) {
			driveFromHeld()
			return
		}

		notice = 'stop-sent'
		if (stop) {
			clearTimeout(secondStopTimeoutId)
			stop()
		} else {
			sendZero()
		}
	}

	function isTextField(target: EventTarget | null) {
		if (target instanceof HTMLTextAreaElement) {
			return true
		}

		if (target instanceof HTMLInputElement) {
			return !nonTextInputTypes.has(target.type)
		}

		return target instanceof HTMLElement && target.isContentEditable
	}

	function isRangeInput(target: EventTarget | null) {
		return target instanceof HTMLInputElement && target.type === 'range'
	}

	function driveKeyDirection(event: KeyboardEvent) {
		if (!capture.isCaptured || event.ctrlKey || event.metaKey || event.altKey) {
			return undefined
		}

		if (isTextField(event.target)) {
			return undefined
		}

		// A focused slider steps on the arrow keys, so those stay with it. W A S D still drive.
		if (isRangeInput(event.target) && event.key.startsWith(ARROW_KEY_PREFIX)) {
			return undefined
		}

		return directionByKey.get(event.key.toLowerCase())
	}

	// stopImmediatePropagation in the capture phase, so a captured drive key never reaches a sibling
	// window listener, such as the config builder's "A" hotkey. stopPropagation leaves siblings running.
	function onWindowKeydown(event: KeyboardEvent) {
		if (capture.isCaptured && event.key === 'Escape') {
			capture.release()
			return
		}

		const direction = driveKeyDirection(event)
		if (!direction) {
			return
		}

		event.stopImmediatePropagation()
		event.preventDefault()
		if (event.repeat || !canStartHold) {
			return
		}

		heldByKey[direction] = true
		driveFromHeld()
	}

	// Read from the key alone. A held key releases whatever has focus and whatever modifier is down by then.
	function onWindowKeyup(event: KeyboardEvent) {
		const direction = directionByKey.get(event.key.toLowerCase())
		if (!direction || !heldByKey[direction]) {
			return
		}

		event.stopImmediatePropagation()
		event.preventDefault()
		heldByKey[direction] = false
		driveFromHeld()
	}

	// Focus moves to the toggle on pointerdown, so the text field that held focus is read before then.
	function onTogglePointerDown() {
		wasTextFieldFocusedAtTogglePress = isTextField(document.activeElement)
	}

	function engageOrRelease() {
		const isRefused = wasTextFieldFocusedAtTogglePress
		wasTextFieldFocusedAtTogglePress = false
		if (!isConnected) {
			return
		}

		if (capture.isCaptured) {
			capture.release()
			return
		}

		if (isRefused) {
			notice = 'engage-refused'
			return
		}

		notice = null
		capture.engage()
	}

	function startPointerHold(direction: DriveDirection) {
		if (!canStartHold) {
			return
		}

		heldByPointer[direction] = true
		driveFromHeld()
	}

	function endPointerHold(direction: DriveDirection) {
		if (!heldByPointer[direction]) {
			return
		}

		heldByPointer[direction] = false
		driveFromHeld()
	}

	// An effect, not $derived: a dropped connection must end capture and send one Stop, a side effect.
	$effect(() => {
		if (!isConnected && capture.isCaptured) {
			capture.release()
		}
	})

	$effect(() => {
		return () => {
			capture.release()
			clearTimeout(secondStopTimeoutId)
		}
	})
</script>

<svelte:window
	onkeydowncapture={onWindowKeydown}
	onkeyupcapture={onWindowKeyup}
	onblur={() => {
		capture.release()
	}}
	onfocusin={(event) => {
		if (isTextField(event.target)) {
			capture.release()
		}
	}}
/>

<svelte:document
	onvisibilitychange={() => {
		if (document.visibilityState === 'hidden') {
			capture.release()
		}
	}}
/>

<div
	class="@container min-w-0"
	{@attach clickOutside(() => {
		capture.release()
	})}
>
	<div
		class="flex flex-col gap-2 @md:grid @md:grid-cols-[--spacing(49)_minmax(0,--spacing(80))] @md:items-start @md:gap-x-4"
	>
		<FieldMessage
			class="@md:col-start-2 @md:row-start-1"
			message={isPowerOutOfRange
				? `Enter ${MIN_POWER_FRACTION} to ${MAX_POWER_FRACTION}.`
				: undefined}
			state={isPowerOutOfRange ? 'error' : undefined}
		>
			{#snippet children(field)}
				<Slider
					label="Power"
					min={MIN_POWER_FRACTION}
					max={MAX_POWER_FRACTION}
					step={POWER_STEP}
					state={isPowerOutOfRange ? 'error' : undefined}
					{...field}
					{...powerDraft.attributes}
					bind:value={
						() => powerFraction,
						(next) => {
							powerFraction = powerDraft.clamp(next)
						}
					}
				/>
			{/snippet}
		</FieldMessage>

		<div class="flex flex-col gap-2 @md:col-start-1 @md:row-span-2 @md:row-start-1">
			<p
				id={holdHintId}
				class="text-subtle-2 text-xs"
			>
				Hold to drive
			</p>
			<div class="grid grid-cols-[repeat(3,max-content)] gap-2">
				{#each DRIVE_BUTTONS as button (button.direction)}
					{@const { direction, label, key, icon, iconClass, gridClass } = button}
					<div class={['flex', gridClass]}>
						<HeldBack reason={driveHeldBackReason}>
							{#snippet children(heldBack)}
								<button
									aria-label="{label} ({key})"
									class={[
										'button button-compact h-8.5 w-15 touch-none',
										isHeld(direction) && 'button-dark',
									]}
									type="button"
									{...heldBack}
									aria-describedby={padDescription(heldBack['aria-describedby'])}
									{@attach pressAndHold({
										onPress: () => {
											startPointerHold(direction)
										},
										onRelease: () => {
											endPointerHold(direction)
										},
									})}
								>
									<Icon
										class={iconClass}
										{icon}
										size="sm"
									/>
									<span class={['font-semibold', keycapColorClass(direction)]}>
										{key}
									</span>
								</button>
							{/snippet}
						</HeldBack>
					</div>
				{/each}
			</div>

			<div class="flex">
				<HeldBack reason={keyboardHeldBackReason}>
					{#snippet children(heldBack)}
						<button
							class={['button button-compact', capture.isCaptured && 'button-dark']}
							type="button"
							aria-pressed={capture.isCaptured}
							{...heldBack}
							onpointerdown={onTogglePointerDown}
							onclick={engageOrRelease}
						>
							Keyboard control
						</button>
					{/snippet}
				</HeldBack>
			</div>
		</div>

		<!-- Always mounted so screen readers announce it. Empty, its -mt-2 cancels the gap-2 before it. -->
		<p
			class="text-subtle-2 text-xs empty:-mt-2 @md:col-start-2 @md:row-start-2"
			role="status"
		>
			{#if capture.isCaptured}
				Keyboard captured. W A S D and arrows drive. <span class="text-link">Esc</span>
				to release.
			{:else if notice === 'stop-sent'}
				Keyboard released while driving. Sent Stop.
			{:else if notice === 'engage-refused'}
				Keyboard not captured while a text field has focus.
			{/if}
		</p>
	</div>
</div>
