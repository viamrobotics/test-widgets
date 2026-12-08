<script
	module
	lang="ts"
>
	const MISSING_VALUE_REASON = 'Enter an angle and an angular velocity.'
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
		spin: (angleDeg: number, degsPerSec: number) => void
	}

	const { spin, isBusy = false }: Props = $props()

	let angle = $state<number | undefined>(90)
	let degsPerSec = $state<number | undefined>(45)

	// An empty field is `undefined`, so it holds back Execute.
	const validAngle: number | undefined = $derived(
		angle !== undefined && Number.isFinite(angle) ? angle : undefined
	)

	const validDegsPerSec: number | undefined = $derived(
		degsPerSec !== undefined && Number.isFinite(degsPerSec) ? degsPerSec : undefined
	)

	const heldBackReason = $derived.by(() => {
		if (isBusy) return BASE_BUSY_REASON
		if (validAngle === undefined || validDegsPerSec === undefined) return MISSING_VALUE_REASON
		return undefined
	})
</script>

<div class="field-grid w-full gap-y-1">
	<NumberField
		bind:value={angle}
		label="Angle"
		hint="The angle to spin in degrees. Positive is left, negative is right."
		suffix="°"
		state={validAngle === undefined ? 'error' : undefined}
		clearable
	/>
	<NumberField
		bind:value={degsPerSec}
		label="Angular velocity"
		hint="The angular velocity at which to spin in degrees per second. Given a positive angle and a positive velocity, the base turns to the left (for built-in base models)."
		suffix="°/s"
		state={validDegsPerSec === undefined ? 'error' : undefined}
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
							validAngle !== undefined &&
							validDegsPerSec !== undefined
						) {
							spin(validAngle, validDegsPerSec)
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
