<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'
	import { FieldStates, Icon } from '@viamrobotics/prime-ui'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'

	import { DEFAULT_RPM } from './default-rpm'
	import { MOTION_BUSY_REASON } from './motion-busy-reason'

	interface Props {
		/** True while another motion call is in flight, which holds back Go to. @default false */
		isBusy?: boolean
		goTo: (rpm: number, pos: number) => void
	}

	const { goTo, isBusy = false }: Props = $props()

	let targetPosition = $state<number | undefined>(0.5)
	let rpm = $state<number | undefined>(DEFAULT_RPM)

	// An empty field is `undefined`, so it holds back Go to.
	const validRpm: number | undefined = $derived(
		rpm !== undefined && Number.isFinite(rpm) ? rpm : undefined
	)

	const validTargetPosition: number | undefined = $derived(
		targetPosition !== undefined && Number.isFinite(targetPosition) ? targetPosition : undefined
	)

	const heldBackReason = $derived.by(() => {
		if (isBusy) return MOTION_BUSY_REASON
		if (validRpm === undefined || validTargetPosition === undefined) {
			return 'Enter an RPM and a target position.'
		}

		return undefined
	})

	function execute() {
		if (
			heldBackReason !== undefined ||
			validRpm === undefined ||
			validTargetPosition === undefined
		) {
			return
		}

		goTo(validRpm, validTargetPosition)
	}
</script>

<div class="field-grid w-full gap-y-2">
	<FieldMessage
		message={validRpm === undefined ? 'Enter a speed in RPM.' : undefined}
		state={validRpm === undefined ? FieldStates.Error : undefined}
	>
		{#snippet children(field)}
			<NumberField
				bind:value={rpm}
				label="RPM"
				hint="Speed at which the motor will move in revolutions per minute. Absolute value."
				state={validRpm === undefined ? FieldStates.Error : undefined}
				clearable
				{...field}
			/>
		{/snippet}
	</FieldMessage>
	<FieldMessage
		message={validTargetPosition === undefined
			? 'Enter the target position in revolutions.'
			: undefined}
		state={validTargetPosition === undefined ? FieldStates.Error : undefined}
	>
		{#snippet children(field)}
			<NumberField
				bind:value={targetPosition}
				label="Target position"
				hint="Target position the motor will turn to in revolutions from home/zero."
				step={0.1}
				state={validTargetPosition === undefined ? FieldStates.Error : undefined}
				clearable
				{...field}
			/>
		{/snippet}
	</FieldMessage>
	<div class="flex justify-end">
		<HeldBack reason={heldBackReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={execute}
				>
					<Icon icon={mdiPlayCircleOutline} />
					Go to
				</button>
			{/snippet}
		</HeldBack>
	</div>
</div>
