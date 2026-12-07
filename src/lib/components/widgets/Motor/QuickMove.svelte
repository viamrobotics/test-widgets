<script
	module
	lang="ts"
>
	const DEFAULT_POWER_FRACTION = 0.5
	const POWER_STEP = 0.05
</script>

<script lang="ts">
	import { Slider } from '@viamrobotics/prime-controls'

	import type { Direction } from './motor-direction'

	import HoldDirectionButtons from './HoldDirectionButtons.svelte'
	import { MOTION_BUSY_REASON } from './motion-busy-reason'
	import { resolvePowerRange } from './resolve-power-range'

	interface Props {
		/** True while another motion call is in flight, which holds back the button not held. @default false */
		isBusy?: boolean
		/**
		 * The lowest power fraction the slider reaches, from the gpio motor config's `min_power_pct`,
		 * a fraction from 0 to 1. Used only when 0 <= min < max <= 1. @default 0
		 */
		minPowerPct?: number
		/**
		 * The highest power fraction the slider reaches, from the gpio motor config's `max_power_pct`,
		 * a fraction from 0 to 1. Used only when 0 <= min < max <= 1. @default 1
		 */
		maxPowerPct?: number
		setPower: (power: number) => void
		onrelease: () => void
	}

	const { setPower, onrelease, isBusy = false, minPowerPct, maxPowerPct }: Props = $props()

	// The starting value is clamped into the range, and the slider keeps it there afterward.
	let chosenFraction = $state(DEFAULT_POWER_FRACTION)

	const range = $derived(resolvePowerRange(minPowerPct, maxPowerPct))
	const powerFraction = $derived(Math.min(range.max, Math.max(range.min, chosenFraction)))

	function start(direction: Direction) {
		setPower((direction === 'forward' ? 1 : -1) * powerFraction)
	}
</script>

<div class="flex flex-col gap-1">
	<Slider
		bind:value={() => powerFraction, (next) => (chosenFraction = next)}
		label="Power"
		min={range.min}
		max={range.max}
		step={POWER_STEP}
	/>

	<HoldDirectionButtons
		reason={isBusy ? MOTION_BUSY_REASON : undefined}
		onpress={start}
		{onrelease}
	/>
</div>
