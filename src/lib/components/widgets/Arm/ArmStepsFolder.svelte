<script
	lang="ts"
	module
>
	/** One field the Steps folder can show. */
	export type ArmStepField = 'position' | 'orientation' | 'joint' | 'straight-line'
</script>

<script lang="ts">
	import { Checkbox, Folder } from '@viamrobotics/prime-controls'

	import type { ArmJogSteps } from './arm-jog-steps.svelte'

	import { STEP_SIZE_FIELDS } from './arm-steps-folder'
	import ArmStepSizeField from './ArmStepSizeField.svelte'

	interface Props {
		/** The step sizes this folder edits in place. */
		steps: ArmJogSteps
		/** The fields to show, in this order. */
		fields: readonly ArmStepField[]
	}

	const { steps, fields }: Props = $props()
</script>

<Folder
	title="Steps"
	open={false}
>
	<div class="flex flex-col gap-2">
		{#each fields as field (field)}
			{#if field === 'straight-line'}
				<Checkbox
					bind:checked={
						() => steps.isStraightLine,
						(checked) => {
							steps.isStraightLine = checked
						}
					}
					label="Move in a straight line"
				/>
			{:else}
				{@const stepSize = STEP_SIZE_FIELDS[field]}
				<ArmStepSizeField
					label={stepSize.label}
					suffix={stepSize.suffix}
					min={stepSize.min}
					max={stepSize.max}
					bind:value={steps[stepSize.key]}
				/>
			{/if}
		{/each}
	</div>
</Folder>
