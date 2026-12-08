<script
	module
	lang="ts"
>
	const PERCENT = 100
	const CONFIDENCE_DECIMALS = 2
</script>

<script lang="ts">
	import type { Detection } from '@viamrobotics/sdk'

	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'

	interface Props {
		detections: Detection[]
	}

	const { detections }: Props = $props()

	function formatBox({ xMin, yMin, xMax, yMax }: Detection): string | undefined {
		if (xMin === undefined || yMin === undefined || xMax === undefined || yMax === undefined) {
			return undefined
		}

		return `(${xMin.toString()}, ${yMin.toString()}) to (${xMax.toString()}, ${yMax.toString()})`
	}
</script>

{#if detections.length === 0}
	<ReadoutRow
		label="Detections"
		value={undefined}
	/>
{:else}
	<ul
		aria-label="Detections"
		class="flex flex-col gap-2"
	>
		{#each detections as detection, index (`${index.toString()}:${detection.className}`)}
			{@const box = formatBox(detection)}
			<li class="flex min-w-0 flex-col gap-0.5">
				<ReadoutRow
					label={detection.className}
					value={formatNumeric(detection.confidence * PERCENT, CONFIDENCE_DECIMALS)}
					suffix="%"
				/>
				{#if box !== undefined}
					<p class="text-subtle-2 text-xs">{box}</p>
				{/if}
			</li>
		{/each}
	</ul>
{/if}
