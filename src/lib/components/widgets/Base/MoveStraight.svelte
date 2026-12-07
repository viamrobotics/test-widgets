<script
	module
	lang="ts"
>
	const MISSING_VALUE_REASON = 'Enter a distance and a speed.'
</script>

<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'
	import HeldBack from '#lib/components/HeldBack.svelte'

	import { BASE_BUSY_REASON } from './base-state'

	interface Props {
		/** True while another motion call is in flight, which holds back Execute. @default false */
		isBusy?: boolean
		moveStraight: (distanceMm: number, mmPerSec: number) => void
	}

	const { moveStraight, isBusy = false }: Props = $props()

	let distanceMm = $state<number | undefined>(200)
	let mmPerSec = $state<number | undefined>(100)

	// An empty field is `undefined`, so it holds back Execute.
	const validDistance: number | undefined = $derived(
		distanceMm !== undefined && Number.isFinite(distanceMm) ? distanceMm : undefined
	)

	const validSpeed: number | undefined = $derived(
		mmPerSec !== undefined && Number.isFinite(mmPerSec) ? mmPerSec : undefined
	)

	const heldBackReason = $derived.by(() => {
		if (isBusy) return BASE_BUSY_REASON
		if (validDistance === undefined || validSpeed === undefined) return MISSING_VALUE_REASON
		return undefined
	})
</script>

<div class="field-grid w-full gap-y-1">
	<NumberField
		bind:value={distanceMm}
		label="Distance"
		hint="Positive is forward, negative is backward"
		suffix="mm"
		state={validDistance === undefined ? 'error' : undefined}
		clearable
	/>
	<NumberField
		bind:value={mmPerSec}
		label="Speed"
		hint="Positive is forward, negative is backward"
		suffix="mm/s"
		state={validSpeed === undefined ? 'error' : undefined}
		clearable
	/>
	<div class="flex justify-end">
		<HeldBack reason={heldBackReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={() => {
						if (
							heldBackReason === undefined &&
							validDistance !== undefined &&
							validSpeed !== undefined
						) {
							moveStraight(validDistance, validSpeed)
						}
					}}
				>
					<Icon icon={mdiPlayCircleOutline} />
					Execute
				</button>
			{/snippet}
		</HeldBack>
	</div>
</div>
