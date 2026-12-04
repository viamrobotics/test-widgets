<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'
	import { Hint, Icon } from '@viamrobotics/prime-ui'
	import HeldBack from '#lib/components/HeldBack.svelte'

	import { MOTION_BUSY_REASON } from './motion-busy-reason'

	interface Props {
		setPower: (_: number) => void
		/** True while another motion call is in flight, which holds back Set power. @default false */
		isBusy?: boolean
	}

	const { setPower, isBusy = false }: Props = $props()

	const MIN_POWER = -1
	const MAX_POWER = 1
	const POWER_ERROR = 'Enter a power from -1 to 1.'

	const powerErrorId = $props.id()

	let power = $state<number | undefined>(0.5)

	// Typing is not clamped, so an empty or out-of-range field holds back Set power.
	const validPower: number | undefined = $derived(
		power !== undefined && Number.isFinite(power) && power >= MIN_POWER && power <= MAX_POWER
			? power
			: undefined
	)

	const heldBackReason = $derived.by(() => {
		if (isBusy) return MOTION_BUSY_REASON
		if (validPower === undefined) return POWER_ERROR
		return undefined
	})
	// The error under the field already shows the blocked sentence, so the button points at it.
	const heldBackReasonId = $derived(isBusy || validPower !== undefined ? undefined : powerErrorId)

	const execute = () => {
		if (heldBackReason !== undefined || validPower === undefined) return
		setPower(validPower)
	}
</script>

<div class="flex w-full flex-col gap-1">
	<div class="flex w-full flex-wrap items-end gap-2">
		<NumberField
			label="Power"
			hint="The percentage of max power to send to the motor, in the range of –1.0 to 1.0. 1 is 100% power forward, –1 is 100% power backward."
			min={MIN_POWER}
			max={MAX_POWER}
			step={0.1}
			state={validPower === undefined ? 'error' : undefined}
			aria-describedby={validPower === undefined ? powerErrorId : undefined}
			class="min-w-40 flex-1"
			clearable
			bind:value={power}
		/>
		<div class="ml-auto">
			<HeldBack
				reason={heldBackReason}
				reasonId={heldBackReasonId}
			>
				{#snippet children(heldBack)}
					<button
						type="button"
						class="button button-dark button-compact"
						{...heldBack}
						onclick={execute}
					>
						<Icon icon={mdiPlayCircleOutline} />
						Set power
					</button>
				{/snippet}
			</HeldBack>
		</div>
	</div>
	{#if validPower === undefined}
		<Hint
			id={powerErrorId}
			state="error"
		>
			{POWER_ERROR}
		</Hint>
	{/if}
</div>
