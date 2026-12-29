<script lang="ts">
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'

	interface Props {
		/** `undefined` until the first reply. */
		positions: number[] | undefined
	}

	const { positions }: Props = $props()

	// The row count comes with the reply, so one empty row holds the place until then.
	const rows = $derived(positions?.length ? positions : [undefined])
</script>

<div
	aria-label="Axis positions"
	class="flex min-w-0 flex-col gap-1"
	role="group"
>
	{#each rows as position, index (index)}
		<ReadoutRow
			label="Axis {index}"
			value={position === undefined ? undefined : formatNumeric(position)}
			suffix="mm"
		/>
	{/each}
</div>
