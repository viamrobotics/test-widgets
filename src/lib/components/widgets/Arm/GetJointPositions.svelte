<script lang="ts">
	import AngleUnitToggle from '#lib/components/AngleUnitToggle.svelte'
	import CopyButton from '#lib/components/CopyButton.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { degreesToRadians, formatNumeric } from '#lib/format.js'

	interface Props {
		positions: number[]
	}

	const { positions }: Props = $props()

	let useRadians = $state(false)

	const displayPositions = $derived(
		positions.map((pos) => (useRadians ? degreesToRadians(pos) : pos))
	)

	const labelId = $props.id()

	const copyData = $derived(`[${displayPositions.join(', ')}]`)
</script>

<div class="flex min-w-0 flex-col gap-3">
	<div class="flex items-center gap-1">
		<span
			id={labelId}
			class="control-label min-w-0 flex-1 truncate"
		>
			Current Positions
		</span>
		<AngleUnitToggle
			{useRadians}
			onToggle={() => {
				useRadians = !useRadians
			}}
		/>
		<CopyButton data={copyData} />
	</div>

	<div
		role="group"
		aria-labelledby={labelId}
		class="flex flex-col gap-1"
	>
		<!-- joint ids are just the index in the list of values, we need to use index for the key -->
		{#each displayPositions as pos, index (index)}
			<ReadoutRow
				label="Joint {index}"
				value={formatNumeric(pos)}
				suffix={useRadians ? 'rad' : '°'}
			/>
		{/each}
	</div>
</div>
