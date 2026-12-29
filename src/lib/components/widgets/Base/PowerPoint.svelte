<script
	module
	lang="ts"
>
	import { type PointAxis } from '@viamrobotics/prime-controls'

	const POWER_MIN = -1
	const POWER_MAX = 1
	const POWER_STEP = 0.05
	const AXES: PointAxis[] = ['x', 'y', 'z']
</script>

<script lang="ts">
	import { Point, type PointAxisOptions, type PointValue } from '@viamrobotics/prime-controls'
	import FieldMessage from '#lib/components/FieldMessage.svelte'

	import { useRangeDraft } from './useRangeDraft'

	interface Props {
		label: string
		hint: string
		/** The power on each axis. Always inside -1 to 1. */
		value: PointValue
	}

	let { label, hint, value = $bindable() }: Props = $props()

	const draft = useRangeDraft({ min: POWER_MIN, max: POWER_MAX })

	function axisOptions(axis: PointAxis): PointAxisOptions {
		return draft.isOutOfRange(AXES.indexOf(axis)) ? { state: 'error' } : {}
	}

	const axes = $derived({ x: axisOptions('x'), y: axisOptions('y'), z: axisOptions('z') })

	// Typing is unclamped, so the stored power is, and a typed value past a limit never goes out.
	function setPower(next: PointValue) {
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
	{#snippet wrapField(axis, field)}
		{@const isOutOfRange = draft.isOutOfRange(AXES.indexOf(axis))}
		<FieldMessage
			message={isOutOfRange ? `Enter ${POWER_MIN} to ${POWER_MAX}.` : undefined}
			state={isOutOfRange ? 'error' : undefined}
		>
			{#snippet children(message)}
				{@render field(message['aria-describedby'])}
			{/snippet}
		</FieldMessage>
	{/snippet}
</Point>
