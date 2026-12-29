<script
	module
	lang="ts"
>
	const MIN_POWER = -1
	const MAX_POWER = 1
	const POWER_ERROR = 'Enter a power from -1 to 1.'
</script>

<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'
	import { FieldStates, Icon } from '@viamrobotics/prime-ui'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'

	import { MOTION_BUSY_REASON } from './motion-busy-reason'

	interface Props {
		/** True while another motion call is in flight, which holds back Set power. @default false */
		isBusy?: boolean
		setPower: (_: number) => void
	}

	const { setPower, isBusy = false }: Props = $props()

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

	function execute() {
		if (heldBackReason !== undefined || validPower === undefined) return
		setPower(validPower)
	}
</script>

<div class="flex w-full flex-wrap items-end gap-2">
	<FieldMessage
		class="min-w-40 flex-1"
		message={validPower === undefined ? POWER_ERROR : undefined}
		state={validPower === undefined ? FieldStates.Error : undefined}
	>
		{#snippet children(field)}
			<NumberField
				bind:value={power}
				label="Power"
				hint="The percentage of max power to send to the motor, in the range of –1.0 to 1.0. 1 is 100% power forward, –1 is 100% power backward."
				min={MIN_POWER}
				max={MAX_POWER}
				step={0.1}
				state={validPower === undefined ? FieldStates.Error : undefined}
				clearable
				{...field}
			/>
		{/snippet}
	</FieldMessage>
	<div class="ml-auto">
		<HeldBack reason={heldBackReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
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
