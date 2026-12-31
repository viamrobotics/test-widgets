<!--
@component
Moves the gripper to input values you enter, using `goToInputs`, and reads the current inputs with `getCurrentInputs` to fill the fields. It shares the motion group with Open, Grab, and OpenGrab, so while one call is in flight the others are disabled and a press is dropped, never queued. An edited field holds its value while the gripper moves and warns when the live value drifts from it. Execute is held back while the last read of the inputs failed. The gripper must report inputs, or there are no fields to edit.
-->
<script
	module
	lang="ts"
>
	const INPUT_DRIFT_THRESHOLD = 0.01
	const INPUT_STEP = 0.01
	// Inputs come in the gripper's own units, so this leaves room for degrees or millimeters.
	const LONGEST_INPUT = '-999.99'
</script>

<script lang="ts">
	import { mdiBackupRestore, mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'
	import { FieldStates, Icon } from '@viamrobotics/prime-ui'
	import { GripperClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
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

	const targets = useEditedTargets<number>(
		(index) => currentInputs[index] ?? 0,
		() => INPUT_DRIFT_THRESHOLD
	)

	const currentInputs = $derived(currentInputsQuery.data ?? [])

	const desiredInputs = $derived(currentInputs.map((_, index) => targets.target(index)))
	const invalidInputIndex = $derived(desiredInputs.findIndex((value) => !Number.isFinite(value)))
	const invalidReason = $derived(
		invalidInputIndex === -1
			? undefined
			: `Enter a value for Input ${invalidInputIndex} to execute.`
	)
	const busyReason = $derived(motion.isBusy ? GRIPPER_BUSY_REASON : undefined)
	// A failed read keeps its last value, and an unedited input would be sent back to it.
	const readFailedReason = $derived(
		currentInputsQuery.isError ? "Can't read the gripper's inputs." : undefined
	)
	const blockedReason = $derived(invalidReason ?? busyReason ?? readFailedReason)

	function fieldIndicator(index: number): StatusIndicator | undefined {
		if (index === invalidInputIndex && invalidReason !== undefined) {
			return { state: FieldStates.Error, message: invalidReason }
		}

		const drift = targets.drift(index)
		if (drift === undefined) return undefined
		return {
			state: FieldStates.Warn,
			message: `Gripper moved ${formatNumeric(drift)} since you edited Input ${index}.`,
		}
	}

	// An empty field holds `NaN` in the edits, and `NumberField` draws `undefined` as an empty field.
	function fieldValue(index: number) {
		const target = targets.target(index)
		return Number.isNaN(target) ? undefined : target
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
		<div class="field-grid gap-y-2">
			{#each currentInputs as liveValue, index (index)}
				{@const indicator = fieldIndicator(index)}
				<FieldMessage
					message={indicator?.message}
					state={indicator?.state}
				>
					{#snippet children(field)}
						<NumberField
							bind:value={
								() => fieldValue(index),
								(next) => {
									targets.edit(index, next ?? Number.NaN)
								}
							}
							label="Input {index}"
							step={INPUT_STEP}
							state={indicator?.state}
							clearable
							action={{
								icon: mdiBackupRestore,
								label: `Reset Input ${index} to ${formatNumeric(liveValue)}`,
								text: formatNumeric(liveValue),
								longestText: LONGEST_INPUT,
								disabled: !targets.isEdited(index),
								onclick: () => {
									targets.reset(index)
								},
							}}
							{...field}
						/>
					{/snippet}
				</FieldMessage>
			{/each}
		</div>
		<div class="flex flex-col items-end">
			<HeldBack reason={blockedReason}>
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
		</div>
	{:else}
		<ReadoutRow
			label="Inputs"
			value={undefined}
		/>
	{/if}
</ApiSection>
