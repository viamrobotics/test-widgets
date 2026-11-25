<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'
	import { Hint, Icon } from '@viamrobotics/prime-ui'
	import HeldBack from '#lib/components/HeldBack.svelte'

	import { DEFAULT_RPM } from './default-rpm'
	import { MOTION_BUSY_REASON } from './motion-busy-reason'

	interface Props {
		goTo: (rpm: number, pos: number) => void
		/** True while another motion call is in flight, which holds back Go to. @default false */
		isBusy?: boolean
	}

	const { goTo, isBusy = false }: Props = $props()

	const instanceId = $props.id()
	const rpmErrorId = `${instanceId}-rpm-error`
	const positionErrorId = `${instanceId}-position-error`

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

	const execute = () => {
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

<div class="field-grid w-full gap-y-1">
	<NumberField
		label="RPM"
		hint="Speed at which the motor will move in revolutions per minute. Absolute value."
		state={validRpm === undefined ? 'error' : undefined}
		aria-describedby={validRpm === undefined ? rpmErrorId : undefined}
		clearable
		bind:value={rpm}
	/>
	{#if validRpm === undefined}
		<Hint
			id={rpmErrorId}
			state="error"
		>
			Enter a speed in RPM.
		</Hint>
	{/if}
	<NumberField
		label="Target position"
		hint="Target position the motor will turn to in revolutions from home/zero."
		step={0.1}
		state={validTargetPosition === undefined ? 'error' : undefined}
		aria-describedby={validTargetPosition === undefined ? positionErrorId : undefined}
		clearable
		bind:value={targetPosition}
	/>
	{#if validTargetPosition === undefined}
		<Hint
			id={positionErrorId}
			state="error"
		>
			Enter the target position in revolutions.
		</Hint>
	{/if}
	<div class="flex justify-end">
		<HeldBack reason={heldBackReason}>
			{#snippet children(heldBack)}
				<button
					type="button"
					class="button button-dark button-compact"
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
