<script lang="ts">
	import type { Vector3 } from '@viamrobotics/sdk'

	import AxisReadout from '#lib/components/AxisReadout.svelte'
	import { formatNumeric } from '#lib/format.js'

	interface Props {
		data: Vector3
		unit?: string
	}

	const { data, unit = '' }: Props = $props()

	function formatOrUndefined(value: number | undefined) {
		return value === undefined ? undefined : formatNumeric(value)
	}

	const suffix = $derived(unit === '' ? undefined : unit)

	const cells = $derived([
		{ tag: 'X', value: formatOrUndefined(data.x) },
		{ tag: 'Y', value: formatOrUndefined(data.y) },
		{ tag: 'Z', value: formatOrUndefined(data.z) },
	])
</script>

<!-- One box a line until three fit side by side with "-1234.56 m/s²" in each, so no value is cut short. -->
<div class="@container min-w-0">
	<div class="grid grid-cols-1 gap-x-2 gap-y-1 @min-[23.75rem]:grid-cols-3">
		{#each cells as cell (cell.tag)}
			<AxisReadout
				label={cell.tag}
				value={cell.value}
				{suffix}
			/>
		{/each}
	</div>
</div>
