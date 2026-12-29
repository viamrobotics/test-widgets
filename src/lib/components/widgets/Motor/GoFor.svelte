<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'
	import { FieldStates, Icon } from '@viamrobotics/prime-ui'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'

	import { DEFAULT_RPM } from './default-rpm'
	import { MOTION_BUSY_REASON } from './motion-busy-reason'

	interface Props {
		/** True while another motion call is in flight, which holds back Go for. @default false */
		isBusy?: boolean
		goFor: (rpm: number, revolutions: number) => void
	}

	const { goFor, isBusy = false }: Props = $props()

	let revolutions = $state<number | undefined>(1)
	let rpm = $state<number | undefined>(DEFAULT_RPM)

	// An empty field is `undefined`, so it holds back Go for.
	const validRpm: number | undefined = $derived(
		rpm !== undefined && Number.isFinite(rpm) ? rpm : undefined
	)

	const validRevolutions: number | undefined = $derived(
		revolutions !== undefined && Number.isFinite(revolutions) ? revolutions : undefined
	)

	const heldBackReason = $derived.by(() => {
		if (isBusy) return MOTION_BUSY_REASON
		if (validRpm === undefined || validRevolutions === undefined) {
			return 'Enter an RPM and the number of revolutions to turn.'
		}

		return undefined
	})

	function execute() {
		if (heldBackReason !== undefined || validRpm === undefined || validRevolutions === undefined) {
			return
		}

		goFor(validRpm, validRevolutions)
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
				hint="Speed at which the motor will move in revolutions per minute. Positive is forward, negative is backward. If both Revolutions and RPM are negative, the motor spins forward."
				state={validRpm === undefined ? FieldStates.Error : undefined}
				clearable
				{...field}
			/>
		{/snippet}
	</FieldMessage>
	<FieldMessage
		message={validRevolutions === undefined
			? 'Enter the number of revolutions to turn.'
			: undefined}
		state={validRevolutions === undefined ? FieldStates.Error : undefined}
	>
		{#snippet children(field)}
			<NumberField
				bind:value={revolutions}
				label="Revolutions"
				hint="Number of revolutions the motor will run for. Positive is forward, negative is backward."
				state={validRevolutions === undefined ? FieldStates.Error : undefined}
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
					Go for
				</button>
			{/snippet}
		</HeldBack>
	</div>
</div>
