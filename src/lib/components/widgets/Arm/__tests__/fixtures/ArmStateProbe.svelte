<script
	lang="ts"
	module
>
	const PROBE_POSITION_STEP_MILLIMETERS = 20
</script>

<script lang="ts">
	import { untrack } from 'svelte'

	import { useArmState } from '../../arm-state'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const { jogSteps, holdCancel, motion, manualMode } = untrack(() =>
		useArmState(partID, resourceName)
	)

	let holdCancelCount = $state(0)

	$effect(() =>
		holdCancel.subscribe(() => {
			holdCancelCount += 1
		})
	)

	function holdUntilNever() {
		return new Promise<void>(() => {})
	}
</script>

<div
	aria-label="Arm state of {resourceName}"
	role="group"
>
	<output aria-label="Joint step">{jogSteps.jointDegrees}</output>
	<output aria-label="Position step">{jogSteps.positionMillimeters}</output>
	<output aria-label="Hold cancels raised">{holdCancelCount}</output>
	<output aria-label="Motion busy">{motion.isBusy}</output>
	<output aria-label="Manual mode busy">{manualMode.isBusy}</output>
	<button
		type="button"
		onclick={() => {
			jogSteps.positionMillimeters = PROBE_POSITION_STEP_MILLIMETERS
		}}
	>
		Set shared position step
	</button>
	<button
		type="button"
		onclick={() => {
			void motion.run(holdUntilNever)
		}}
	>
		Hold shared motion
	</button>
	<button
		type="button"
		onclick={() => {
			void manualMode.run(holdUntilNever)
		}}
	>
		Hold shared manual mode
	</button>
</div>
