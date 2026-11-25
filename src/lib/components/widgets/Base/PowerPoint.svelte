<script lang="ts">
	import {
		Point,
		type PointAxis,
		type PointAxisOptions,
		type PointValue,
	} from '@viamrobotics/prime-controls'
	import { Hint } from '@viamrobotics/prime-ui'

	import { useRangeDraft } from './use-range-draft.svelte'

	interface Props {
		label: string
		hint: string
		/** The power on each axis. Always inside -1 to 1. */
		value: PointValue
	}

	let { label, hint, value = $bindable() }: Props = $props()

	const POWER_MIN = -1
	const POWER_MAX = 1
	const POWER_STEP = 0.05
	const AXES: PointAxis[] = ['x', 'y', 'z']

	const draft = useRangeDraft({ min: POWER_MIN, max: POWER_MAX })

	const idPrefix = $props.id()
	const hintId = (axis: PointAxis) => `${idPrefix}-${axis}`

	const axisOptions = (axis: PointAxis): PointAxisOptions =>
		draft.isOutOfRange(AXES.indexOf(axis)) ? { state: 'error', describedBy: hintId(axis) } : {}

	const axes = $derived({ x: axisOptions('x'), y: axisOptions('y'), z: axisOptions('z') })

	// Typing is unclamped, so the stored power is, and a typed value past a limit never goes out.
	const setPower = (next: PointValue) => {
		value = {
			x: draft.clamp(next.x),
			y: draft.clamp(next.y),
			z: draft.clamp(next.z ?? 0),
		}
	}
</script>

<Point
	{label}
	{hint}
	min={POWER_MIN}
	max={POWER_MAX}
	step={POWER_STEP}
	{axes}
	{...draft.attributes}
	bind:value={() => value, setPower}
>
	{#snippet details(axis)}
		{#if draft.isOutOfRange(AXES.indexOf(axis))}
			<Hint
				id={hintId(axis)}
				state="error"
			>
				Enter {POWER_MIN} to {POWER_MAX}.
			</Hint>
		{/if}
	{/snippet}
</Point>
