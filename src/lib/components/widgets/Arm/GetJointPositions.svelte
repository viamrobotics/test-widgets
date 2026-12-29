<script lang="ts">
	import AngleUnitToggle from '#lib/components/AngleUnitToggle.svelte'
	import CopyButton from '#lib/components/CopyButton.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { degreesToRadians, formatNumeric } from '#lib/format.js'

	interface Props {
		positions: number[]
	}

	const { positions }: Props = $props()

	const labelId = $props.id()

	let useRadians = $state(false)

	const displayPositions = $derived(
		positions.map((pos) => (useRadians ? degreesToRadians(pos) : pos))
	)

	const copyData = $derived(`[${displayPositions.join(', ')}]`)

	// With no value yet, the first joint's row is already in place and the rest appear under it.
	const rows = $derived(
		displayPositions.length > 0 ? displayPositions.map((pos) => formatNumeric(pos)) : [undefined]
	)
</script>

<div class="flex min-w-0 flex-col gap-2">
	<div class="flex items-center gap-1">
		<span
			id={labelId}
			class="control-label min-w-0 flex-1 truncate"
		>
			Current Positions
		</span>
		<AngleUnitToggle bind:useRadians />
		<!-- Keeps the button's box while there is nothing to copy, so the toggle never moves. -->
		<span class="flex size-6 shrink-0">
			{#if positions.length > 0}
				<CopyButton data={copyData} />
			{/if}
		</span>
	</div>

	<div
		aria-labelledby={labelId}
		class="field-grid gap-y-1"
		role="group"
	>
		<!-- joint ids are just the index in the list of values, we need to use index for the key -->
		{#each rows as value, index (index)}
			<ReadoutRow
				label="Joint {index}"
				{value}
				suffix={useRadians ? 'rad' : '°'}
			/>
		{/each}
	</div>
</div>
