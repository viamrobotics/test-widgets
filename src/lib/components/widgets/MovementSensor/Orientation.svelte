<script lang="ts">
	import type { Orientation } from '@viamrobotics/sdk'

	import AxisReadout from '#lib/components/AxisReadout.svelte'
	import { formatNumeric } from '#lib/format.js'

	interface Props {
		/** `undefined` before the first value. */
		data: Orientation | undefined
	}

	const { data }: Props = $props()

	function formatOrUndefined(value: number | undefined) {
		return value === undefined ? undefined : formatNumeric(value)
	}

	const cells = $derived([
		{ tag: 'OX', value: formatOrUndefined(data?.oX), suffix: undefined },
		{ tag: 'OY', value: formatOrUndefined(data?.oY), suffix: undefined },
		{ tag: 'OZ', value: formatOrUndefined(data?.oZ), suffix: undefined },
		{ tag: 'θ', value: formatOrUndefined(data?.theta), suffix: '°' },
	])
</script>

<!-- θ takes its own row until all four fit side by side with "-0.71" and "-179.99 °", so no value is cut short. -->
<div class="@container min-w-0">
	<div class="grid grid-cols-3 gap-1 @min-[21.5rem]:grid-cols-[1fr_1fr_1fr_1.25fr]">
		{#each cells as cell (cell.tag)}
			<div class={['min-w-0', cell.tag === 'θ' && 'col-span-3 @min-[21.5rem]:col-span-1']}>
				<AxisReadout
					label={cell.tag}
					value={cell.value}
					suffix={cell.suffix}
				/>
			</div>
		{/each}
	</div>
</div>
