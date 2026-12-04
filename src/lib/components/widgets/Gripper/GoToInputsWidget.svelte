<script lang="ts">
	import { mdiBackupRestore, mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'
	import { type FieldState, FieldStates, Icon, Tooltip } from '@viamrobotics/prime-ui'
	import { GripperClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { useEditedTargets } from '#lib/components/use-edited-targets.svelte.js'
	import { formatNumeric } from '#lib/format.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useGripperState } from './gripper-state.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const INPUT_DRIFT_THRESHOLD = 0.01
	const INPUT_STEP = 0.01
	const BUSY_REASON = 'Wait for the gripper to finish moving.'

	const client = createResourceClient(
		GripperClient,
		() => partID,
		() => resourceName
	)

	const currentInputsQuery = createResourceQuery(client, 'getCurrentInputs', {
		refetchInterval: 500,
	})
	const goToInputsMutation = createResourceMutation(client, 'goToInputs')
	const { motion } = untrack(() => useGripperState(partID, resourceName))

	const currentInputs = $derived(currentInputsQuery.data ?? [])

	const targets = useEditedTargets<number>(
		(index) => currentInputs[index] ?? 0,
		() => INPUT_DRIFT_THRESHOLD
	)

	const desiredInputs = $derived(currentInputs.map((_, index) => targets.target(index)))
	const invalidInputIndex = $derived(desiredInputs.findIndex((value) => !Number.isFinite(value)))
	const hasInvalidInput = $derived(invalidInputIndex !== -1)
	const blockedReason = $derived.by(() => {
		if (hasInvalidInput) return `Enter a value for Input ${invalidInputIndex} to execute.`
		return motion.isBusy ? BUSY_REASON : undefined
	})
	const hintId = $props.id()

	interface StatusIndicator {
		state: FieldState
		message: string
	}

	const driftIndicator = (index: number): StatusIndicator | undefined => {
		const drift = targets.drift(index)
		if (drift === undefined) return undefined
		return {
			state: FieldStates.Warn,
			message: `Gripper moved ${formatNumeric(drift)} since you edited Input ${index}.`,
		}
	}

	const fieldState = (index: number, indicator: StatusIndicator | undefined) =>
		index === invalidInputIndex ? FieldStates.Error : indicator?.state

	const fieldDescribedBy = (index: number, indicator: StatusIndicator | undefined) => {
		if (index === invalidInputIndex) return hintId
		return indicator ? `${hintId}-drift-${index}` : undefined
	}

	// An empty field holds `NaN` in the edits, and `NumberField` draws `undefined` as an empty field.
	const fieldValue = (index: number) => {
		const target = targets.target(index)
		return Number.isNaN(target) ? undefined : target
	}

	// The reset button has its own tooltip. The drift tooltip steps aside while it is focused or hovered, so only one is open.
	let openDriftIndex = $state<number>()
	let engagedResetIndex = $state<number>()

	const setDriftOpen = (index: number, isOpen: boolean) => {
		if (isOpen) openDriftIndex = index
		else if (openDriftIndex === index) openDriftIndex = undefined
	}

	const engageReset = (index: number) => {
		engagedResetIndex = index
		setDriftOpen(index, false)
	}

	const releaseReset = () => {
		engagedResetIndex = undefined
	}

	const resetLabel = (index: number, currentText: string) =>
		`Reset Input ${index} to ${currentText}`

	// The reset button lives inside `NumberField`, so the field's wrapper finds it by its accessible name.
	const trackReset = (index: number, target: EventTarget | null, label: string) => {
		const button = target instanceof Element ? target.closest('button') : null
		if (button?.getAttribute('aria-label') === label) engageReset(index)
		else if (engagedResetIndex === index) releaseReset()
	}

	const execute = () => {
		if (blockedReason !== undefined) return
		void motion.run(() => goToInputsMutation.mutateAsync([desiredInputs]))
	}
</script>

<ApiSection
	method="GoToInputs"
	api={ResourceTriplets.Gripper}
	queries={[currentInputsQuery]}
	mutations={[goToInputsMutation]}
	class="min-w-0 grow flex-col gap-2"
>
	{#if currentInputs.length > 0}
		<div class="flex flex-col gap-2">
			{#each currentInputs as liveValue, index (index)}
				{@const indicator = driftIndicator(index)}
				{@const currentText = formatNumeric(liveValue)}
				<div class="flex flex-col gap-1">
					<Tooltip
						disabled={!indicator || engagedResetIndex === index}
						bind:open={() => openDriftIndex === index, (isOpen) => setDriftOpen(index, isOpen)}
					>
						<Tooltip.Trigger class="block min-w-0">
							<div
								role="presentation"
								onfocusin={(event) => {
									trackReset(index, event.target, resetLabel(index, currentText))
								}}
								onfocusout={releaseReset}
								onpointerover={(event) => {
									trackReset(index, event.target, resetLabel(index, currentText))
								}}
								onpointerleave={releaseReset}
							>
								<NumberField
									label="Input {index}"
									step={INPUT_STEP}
									state={fieldState(index, indicator)}
									aria-describedby={fieldDescribedBy(index, indicator)}
									clearable
									action={{
										icon: mdiBackupRestore,
										label: resetLabel(index, currentText),
										disabled: !targets.isEdited(index),
										onclick: () => {
											targets.reset(index)
										},
									}}
									bind:value={
										() => fieldValue(index),
										(next) => {
											targets.edit(index, next ?? Number.NaN)
										}
									}
								/>
							</div>
						</Tooltip.Trigger>
						<Tooltip.Content>{indicator?.message}</Tooltip.Content>
					</Tooltip>
					{#if indicator}
						<!-- The tooltip is not in the page until it opens, so screen readers get the message here. -->
						<span
							id="{hintId}-drift-{index}"
							class="sr-only">{indicator.message}</span
						>
					{/if}
				</div>
			{/each}
		</div>
		<div class="flex flex-col items-end gap-1">
			<HeldBack
				reason={blockedReason}
				reasonId={hasInvalidInput ? hintId : undefined}
			>
				{#snippet children(heldBack)}
					<button
						type="button"
						class="button button-dark button-compact"
						{...heldBack}
						onclick={execute}
					>
						<Icon icon={mdiPlayCircleOutline} />
						Execute
					</button>
				{/snippet}
			</HeldBack>
			{#if hasInvalidInput}
				<span
					id={hintId}
					class="sr-only">{blockedReason}</span
				>
			{/if}
		</div>
	{:else}
		<ReadoutRow
			label="Inputs"
			value={undefined}
		/>
	{/if}
</ApiSection>
