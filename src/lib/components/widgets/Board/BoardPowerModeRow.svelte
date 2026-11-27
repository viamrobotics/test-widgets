<!--
@component
The guarded SetPowerMode control: a Mode select and, for Offline deep, a warning and a Duration.
Offline deep arms before it sends. It shares SetPowerMode's conflict group.
-->
<script lang="ts">
	import { mdiAlert } from '@mdi/js'
	import { NumberField, Select } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'
	import { BoardClient, Duration, PowerMode } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ConfirmStep from '#lib/components/ConfirmStep.svelte'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { untrack } from 'svelte'

	import { useBoardState } from './board-state.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const NORMAL_ITEM = 'normal'
	const OFFLINE_DEEP_ITEM = 'offline-deep'
	const NORMAL_LABEL = 'Normal'
	const OFFLINE_DEEP_LABEL = 'Offline deep'
	const MODE_ITEMS = [
		{ value: NORMAL_ITEM, label: NORMAL_LABEL },
		{ value: OFFLINE_DEEP_ITEM, label: OFFLINE_DEEP_LABEL },
	]
	const OFFLINE_DEEP_WARNING = 'The board may stop answering until it wakes.'
	const DURATION_HINT = 'Enter a duration of 0 seconds or more.'

	const id = $props.id()
	const durationHintId = `${id}-duration`
	const modeReasonId = `${id}-mode-reason`

	const ARMED_MODE_REASON = 'Cancel the Offline deep confirmation to change the mode.'
	const BUSY_REASON = 'Wait for the power mode call in flight to finish.'

	let mode = $state(NORMAL_ITEM)
	let durationSeconds = $state<number | undefined>()
	let isArmed = $state(false)

	const isOfflineDeep = $derived(mode === OFFLINE_DEEP_ITEM)
	const modeLabel = $derived(isOfflineDeep ? OFFLINE_DEEP_LABEL : NORMAL_LABEL)
	// An empty duration sends none, and typing is not clamped, so a bad one holds back Execute.
	const isDurationValid = $derived(
		durationSeconds === undefined || (Number.isFinite(durationSeconds) && durationSeconds >= 0)
	)
	const isDurationHintShown = $derived(isOfflineDeep && !isDurationValid)
	const canExecute = $derived(!isOfflineDeep || isDurationValid)

	const client = createResourceClient(
		BoardClient,
		() => partID,
		() => resourceName
	)
	const setPowerModeMutation = createResourceMutation(client, 'setPowerMode')

	const sectionErrors = useSectionErrors(() => ({ mutations: [setPowerModeMutation] }))

	const { powerMode: guard } = untrack(() => useBoardState(partID, resourceName))
	const blockedReason = $derived.by(() => {
		if (!canExecute) return DURATION_HINT
		return guard.isBusy ? BUSY_REASON : undefined
	})

	// The whole seconds that are both sent and named in the armed status.
	const wholeSeconds = $derived(
		durationSeconds === undefined ? undefined : Math.floor(durationSeconds)
	)

	const buildArguments = (): Parameters<BoardClient['setPowerMode']> => {
		if (!isOfflineDeep) return [PowerMode.NORMAL]
		if (wholeSeconds === undefined) return [PowerMode.OFFLINE_DEEP]
		return [PowerMode.OFFLINE_DEEP, new Duration({ seconds: BigInt(wholeSeconds) })]
	}

	// Whether the last send failed, until the next press.
	let isLastSendFailed = $state(false)

	const send = () => {
		isLastSendFailed = false
		const outcome = guard.run(() => setPowerModeMutation.mutateAsync(buildArguments()))
		return outcome?.then((result) => {
			isLastSendFailed = result === 'failed'
			return result
		})
	}

	const setMode = (next: string | undefined) => {
		if (next !== undefined) mode = next
	}

	const armedStatus = () => {
		if (wholeSeconds === undefined) return 'Confirm to send Offline deep'
		return `Confirm to send Offline deep for ${wholeSeconds} s`
	}

	const statusFor = () => {
		if (guard.isBusy) return `Sending ${modeLabel}.`
		if (isArmed) return armedStatus()
		if (isLastSendFailed) return 'Set power mode failed'
		return ''
	}

	const statusText = $derived(statusFor())
</script>

<ControlSection
	title="Power mode"
	{sectionErrors}
	class="grow flex-col gap-3"
>
	<Section.Body>
		<div class="flex min-w-0 flex-col gap-2">
			<Select
				items={MODE_ITEMS}
				aria-disabled={isArmed ? true : undefined}
				aria-describedby={isArmed ? modeReasonId : undefined}
				bind:value={() => mode, setMode}
				label="Mode"
			/>
			{#if isArmed}
				<span
					id={modeReasonId}
					class="sr-only">{ARMED_MODE_REASON}</span
				>
			{/if}
			{#if isOfflineDeep}
				<p class="text-warning-dark flex items-start gap-1 text-xs">
					<Icon
						icon={mdiAlert}
						size="sm"
					/>
					{OFFLINE_DEEP_WARNING}
				</p>
				<NumberField
					label="Duration"
					suffix="s"
					min={0}
					step={1}
					readonly={isArmed}
					state={isDurationValid ? undefined : 'error'}
					aria-describedby={isDurationHintShown ? durationHintId : undefined}
					clearable
					bind:value={durationSeconds}
				/>
				{#if isDurationHintShown}
					<span
						id={durationHintId}
						class="text-subtle-1 text-xs">{DURATION_HINT}</span
					>
				{/if}
			{/if}
			<ConfirmStep
				label="Execute"
				confirmLabel="Confirm Offline deep"
				isConfirmRequired={isOfflineDeep}
				{blockedReason}
				onconfirm={send}
				bind:isArmed
			/>
			<StatusLine text={statusText} />
		</div>
	</Section.Body>
</ControlSection>
