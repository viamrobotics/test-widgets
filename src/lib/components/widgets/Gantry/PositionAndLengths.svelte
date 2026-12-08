<script lang="ts">
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'

	interface Props {
		positions: number[]
	}

	const { positions }: Props = $props()
</script>

<div
	aria-label="Axis positions"
	class="flex min-w-0 flex-col gap-1"
	role="group"
>
	{#each positions as position, index (index)}
		<ReadoutRow
			label="Axis {index}"
			value={formatNumeric(position)}
			suffix="mm"
		/>
	{/each}
</div>
