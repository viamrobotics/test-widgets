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

	import ArmStepSizeField from './ArmStepSizeField.svelte'

	interface Props {
		/** The step sizes this folder edits in place. */
		steps: ArmJogSteps
		/** The fields to show, in this order. */
		fields: readonly ArmStepField[]
	}

	const { steps, fields }: Props = $props()

	type StepSizeKey = 'positionMillimeters' | 'orientationDegrees' | 'jointDegrees'

	interface StepSizeField {
		label: string
		suffix: string
		min: number
		max: number
		key: StepSizeKey
	}

	const MIN_STEP = 1
	const MAX_POSITION_STEP_MILLIMETERS = 100
	const MAX_ANGLE_STEP_DEGREES = 45

	const STEP_SIZE_FIELDS: Record<Exclude<ArmStepField, 'straight-line'>, StepSizeField> = {
		position: {
			label: 'Position step',
			suffix: 'mm',
			min: MIN_STEP,
			max: MAX_POSITION_STEP_MILLIMETERS,
			key: 'positionMillimeters',
		},
		orientation: {
			label: 'Orientation step',
			suffix: '°',
			min: MIN_STEP,
			max: MAX_ANGLE_STEP_DEGREES,
			key: 'orientationDegrees',
		},
		joint: {
			label: 'Joint step',
			suffix: '°',
			min: MIN_STEP,
			max: MAX_ANGLE_STEP_DEGREES,
			key: 'jointDegrees',
		},
	}
</script>

<Folder
	title="Steps"
	open={false}
>
	<div class="flex flex-col gap-2">
		{#each fields as field (field)}
			{#if field === 'straight-line'}
				<Checkbox
					label="Move in a straight line"
					bind:checked={
						() => steps.isStraightLine,
						(checked) => {
							steps.isStraightLine = checked
						}
					}
				/>
			{:else}
				{@const stepSize = STEP_SIZE_FIELDS[field]}
				<ArmStepSizeField
					label={stepSize.label}
					suffix={stepSize.suffix}
					min={stepSize.min}
					max={stepSize.max}
					value={steps[stepSize.key]}
					onChange={(next) => {
						steps[stepSize.key] = next
					}}
				/>
			{/if}
		{/each}
	</div>
</Folder>
