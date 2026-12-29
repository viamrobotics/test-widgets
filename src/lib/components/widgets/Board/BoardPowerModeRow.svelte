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
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { untrack } from 'svelte'

	import {
		BUSY_REASON,
		DURATION_HINT,
		NORMAL_ITEM,
		OFFLINE_DEEP_ITEM,
		OFFLINE_DEEP_WARNING,
	} from './board-power-mode'
	import {
		ARMED_MODE_REASON,
		MODE_ITEMS,
		NORMAL_LABEL,
		OFFLINE_DEEP_LABEL,
	} from './board-power-mode-row'
	import { useBoardState } from './board-state'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const id = $props.id()
	const modeReasonId = `${id}-mode-reason`

	const client = createResourceClient(
		BoardClient,
		() => partID,
		() => resourceName
	)

	const setPowerModeMutation = createResourceMutation(client, 'setPowerMode')

	const { powerMode: guard } = untrack(() => useBoardState(partID, resourceName))

	const sectionErrors = useSectionErrors(() => ({ mutations: [setPowerModeMutation] }))

	let mode = $state(NORMAL_ITEM)
	let durationSeconds = $state<number | undefined>()
	let isArmed = $state(false)
	// Whether the last send failed, until the next press.
	let isLastSendFailed = $state(false)

	const isOfflineDeep = $derived(mode === OFFLINE_DEEP_ITEM)
	const modeLabel = $derived(isOfflineDeep ? OFFLINE_DEEP_LABEL : NORMAL_LABEL)
	// An empty duration sends none, and typing is not clamped, so a bad one holds back Execute.
	const isDurationValid = $derived(
		durationSeconds === undefined || (Number.isFinite(durationSeconds) && durationSeconds >= 0)
	)

	const canExecute = $derived(!isOfflineDeep || isDurationValid)

	const blockedReason = $derived.by(() => {
		if (!canExecute) return DURATION_HINT
		return guard.isBusy ? BUSY_REASON : undefined
	})

	// The whole seconds that are both sent and named on the confirm button.
	const wholeSeconds = $derived(
		durationSeconds === undefined ? undefined : Math.floor(durationSeconds)
	)

	const confirmLabel = $derived(
		wholeSeconds === undefined
			? 'Confirm Offline deep'
			: `Confirm Offline deep for ${wholeSeconds} s`
	)

	const status = $derived(statusFor())

	function buildArguments(): Parameters<BoardClient['setPowerMode']> {
		if (!isOfflineDeep) return [PowerMode.NORMAL]
		if (wholeSeconds === undefined) return [PowerMode.OFFLINE_DEEP]
		return [PowerMode.OFFLINE_DEEP, new Duration({ seconds: BigInt(wholeSeconds) })]
	}

	function send() {
		isLastSendFailed = false
		const outcome = guard.run(() => setPowerModeMutation.mutateAsync(buildArguments()))
		return outcome?.then((result) => {
			isLastSendFailed = result === 'failed'
			return result
		})
	}

	function setMode(next: string | undefined) {
		if (next !== undefined) mode = next
	}

	function statusFor() {
		if (guard.isBusy) return { text: `Sending ${modeLabel}.`, isFailure: false }
		if (isArmed) return { text: '', isFailure: false }
		if (isLastSendFailed) return { text: 'Set power mode failed', isFailure: true }
		return { text: '', isFailure: false }
	}
</script>

<ControlSection
	title="Power mode"
	class="grow flex-col gap-2"
	{sectionErrors}
>
	<Section.Body>
		<div class="flex min-w-0 flex-col gap-2">
			<Select
				bind:value={() => mode, setMode}
				label="Mode"
				items={MODE_ITEMS}
				aria-disabled={isArmed ? true : undefined}
				aria-describedby={isArmed ? modeReasonId : undefined}
			/>
			{#if isArmed}
				<span
					id={modeReasonId}
					class="sr-only"
				>
					{ARMED_MODE_REASON}
				</span>
			{/if}
			{#if isOfflineDeep}
				<p class="text-warning-dark flex items-start gap-1 text-xs">
					<Icon
						icon={mdiAlert}
						size="sm"
					/>
					{OFFLINE_DEEP_WARNING}
				</p>
				<FieldMessage
					message={isDurationValid ? undefined : DURATION_HINT}
					state={isDurationValid ? undefined : 'error'}
				>
					{#snippet children(field)}
						<NumberField
							bind:value={durationSeconds}
							label="Duration"
							suffix="s"
							min={0}
							step={1}
							readonly={isArmed}
							state={isDurationValid ? undefined : 'error'}
							clearable
							{...field}
						/>
					{/snippet}
				</FieldMessage>
			{/if}
			<div class="flex items-center gap-2">
				<div class="min-w-0 flex-1">
					<StatusLine
						text={status.text}
						isFailure={status.isFailure}
					/>
				</div>
				<ConfirmStep
					bind:isArmed
					label="Execute"
					{confirmLabel}
					isConfirmRequired={isOfflineDeep}
					{blockedReason}
					onconfirm={send}
				/>
			</div>
		</div>
	</Section.Body>
</ControlSection>
