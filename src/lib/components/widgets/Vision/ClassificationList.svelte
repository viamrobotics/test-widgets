<script
	module
	lang="ts"
>
	const PERCENT = 100
	const CONFIDENCE_DECIMALS = 2
</script>

<script lang="ts">
	import type { Classification } from '@viamrobotics/sdk'

	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'

	interface Props {
		classifications: Classification[]
	}

	const { classifications }: Props = $props()
</script>

{#if classifications.length === 0}
	<ReadoutRow
		label="Classifications"
		value={undefined}
	/>
{:else}
	<ul
		aria-label="Classifications"
		class="flex flex-col gap-1"
	>
		{#each classifications as classification, index (`${index.toString()}:${classification.className}`)}
			<li>
				<ReadoutRow
					label={classification.className}
					value={formatNumeric(classification.confidence * PERCENT, CONFIDENCE_DECIMALS)}
					suffix="%"
				/>
			</li>
		{/each}
	</ul>
{/if}
