<!--
@component
Moves the gripper to input values you enter, using `goToInputs`, and reads the current inputs with `getCurrentInputs` to fill the fields. It shares the motion group with Open, Grab, and OpenGrab, so while one call is in flight the others are disabled and a press is dropped, never queued. An edited field holds its value while the gripper moves and warns when the live value drifts from it. The gripper must report inputs, or there are no fields to edit.
-->
<script
	module
	lang="ts"
>
	const INPUT_DRIFT_THRESHOLD = 0.01
	const INPUT_STEP = 0.01
</script>

<script lang="ts">
	import { mdiBackupRestore, mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'
	import { FieldStates, Icon, Tooltip } from '@viamrobotics/prime-ui'
	import { GripperClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { type StatusIndicator } from '#lib/components/status-indicator.js'
	import { useEditedTargets } from '#lib/components/useEditedTargets.js'
	import { formatNumeric } from '#lib/format.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { GRIPPER_BUSY_REASON, useGripperState } from './gripper-state'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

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

	const hintId = $props.id()

	const targets = useEditedTargets<number>(
		(index) => currentInputs[index] ?? 0,
		() => INPUT_DRIFT_THRESHOLD
	)

	// The reset button has its own tooltip. The drift tooltip steps aside while it is focused or hovered, so only one is open.
	let openDriftIndex = $state<number>()
	let engagedResetIndex = $state<number>()

	const currentInputs = $derived(currentInputsQuery.data ?? [])

	const desiredInputs = $derived(currentInputs.map((_, index) => targets.target(index)))
	const invalidInputIndex = $derived(desiredInputs.findIndex((value) => !Number.isFinite(value)))
	const hasInvalidInput = $derived(invalidInputIndex !== -1)
	const blockedReason = $derived.by(() => {
		if (hasInvalidInput) return `Enter a value for Input ${invalidInputIndex} to execute.`
		return motion.isBusy ? GRIPPER_BUSY_REASON : undefined
	})

	function driftIndicator(index: number): StatusIndicator | undefined {
		const drift = targets.drift(index)
		if (drift === undefined) return undefined
		return {
			state: FieldStates.Warn,
			message: `Gripper moved ${formatNumeric(drift)} since you edited Input ${index}.`,
		}
	}

	function fieldState(index: number, indicator: StatusIndicator | undefined) {
		return index === invalidInputIndex ? FieldStates.Error : indicator?.state
	}

	function fieldDescribedBy(index: number, indicator: StatusIndicator | undefined) {
		if (index === invalidInputIndex) return hintId
		return indicator ? `${hintId}-drift-${index}` : undefined
	}

	// An empty field holds `NaN` in the edits, and `NumberField` draws `undefined` as an empty field.
	function fieldValue(index: number) {
		const target = targets.target(index)
		return Number.isNaN(target) ? undefined : target
	}

	function setDriftOpen(index: number, isOpen: boolean) {
		if (isOpen) openDriftIndex = index
		else if (openDriftIndex === index) openDriftIndex = undefined
	}

	function engageReset(index: number) {
		engagedResetIndex = index
		setDriftOpen(index, false)
	}

	function releaseReset() {
		engagedResetIndex = undefined
	}

	function resetLabel(index: number, currentText: string) {
		return `Reset Input ${index} to ${currentText}`
	}

	// The reset button lives inside `NumberField`, so the field's wrapper finds it by its accessible name.
	function trackReset(index: number, target: EventTarget | null, label: string) {
		const button = target instanceof Element ? target.closest('button') : null
		if (button?.getAttribute('aria-label') === label) engageReset(index)
		else if (engagedResetIndex === index) releaseReset()
	}

	function execute() {
		if (blockedReason !== undefined) return
		void motion.run(() => goToInputsMutation.mutateAsync([desiredInputs]))
	}
</script>

<ApiSection
	class="min-w-0 grow flex-col gap-2"
	method="GoToInputs"
	api={ResourceTriplets.Gripper}
	queries={[currentInputsQuery]}
	mutations={[goToInputsMutation]}
>
	{#if currentInputs.length > 0}
		<div class="flex flex-col gap-2">
			{#each currentInputs as liveValue, index (index)}
				{@const indicator = driftIndicator(index)}
				{@const currentText = formatNumeric(liveValue)}
				<div class="flex flex-col gap-1">
					<Tooltip
						bind:open={() => openDriftIndex === index, (isOpen) => setDriftOpen(index, isOpen)}
						disabled={!indicator || engagedResetIndex === index}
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
									bind:value={
										() => fieldValue(index),
										(next) => {
											targets.edit(index, next ?? Number.NaN)
										}
									}
									label="Input {index}"
									step={INPUT_STEP}
									state={fieldState(index, indicator)}
									clearable
									action={{
										icon: mdiBackupRestore,
										label: resetLabel(index, currentText),
										disabled: !targets.isEdited(index),
										onclick: () => {
											targets.reset(index)
										},
									}}
									aria-describedby={fieldDescribedBy(index, indicator)}
								/>
							</div>
						</Tooltip.Trigger>
						<Tooltip.Content>{indicator?.message}</Tooltip.Content>
					</Tooltip>
					{#if indicator}
						<!-- The tooltip is not in the page until it opens, so screen readers get the message here. -->
						<span
							id="{hintId}-drift-{index}"
							class="sr-only"
						>
							{indicator.message}
						</span>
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
						class="button button-dark button-compact"
						type="button"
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
					class="sr-only"
				>
					{blockedReason}
				</span>
			{/if}
		</div>
	{:else}
		<ReadoutRow
			label="Inputs"
			value={undefined}
		/>
	{/if}
</ApiSection>
