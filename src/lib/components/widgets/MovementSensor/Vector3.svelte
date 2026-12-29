<script lang="ts">
	import type { Vector3 } from '@viamrobotics/sdk'

	import AxisReadout from '#lib/components/AxisReadout.svelte'
	import { formatNumeric } from '#lib/format.js'

	interface Props {
		/** `undefined` before the first value. */
		data: Vector3 | undefined
	}

	const { data }: Props = $props()

	function formatOrUndefined(value: number | undefined) {
		return value === undefined ? undefined : formatNumeric(value)
	}

	const cells = $derived([
		{ tag: 'X', value: formatOrUndefined(data?.x) },
		{ tag: 'Y', value: formatOrUndefined(data?.y) },
		{ tag: 'Z', value: formatOrUndefined(data?.z) },
	])
</script>

<div class="grid min-w-0 grid-cols-3 gap-1">
	{#each cells as cell (cell.tag)}
		<AxisReadout
			label={cell.tag}
			value={cell.value}
		/>
	{/each}
</div>
