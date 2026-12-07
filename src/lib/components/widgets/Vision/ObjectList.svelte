<!--
@component
Lists the objects a vision service segmented: each object's point count and its geometries' values.
With `withPreview`, each row has a Preview button that opens the object alone in a scene.
-->
<script
	module
	lang="ts"
>
	// A PCD header names its point count on a `POINTS` line, ahead of the point data.
	const PCD_HEADER_BYTES = 1024
	const POINTS_LINE = /^POINTS\s+(\d+)/m
</script>

<script lang="ts">
	import type { PointCloudObject } from '@viamrobotics/sdk'

	import { Folder } from '@viamrobotics/prime-controls'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'

	import GeometryDetails from './GeometryDetails.svelte'
	import ObjectPreviewDialog from './ObjectPreviewDialog.svelte'

	interface Props {
		objects: PointCloudObject[]
		/** Off for a host that already draws the objects in a scene of its own. */
		withPreview: boolean
	}

	const { objects, withPreview }: Props = $props()

	function countPoints({ pointCloud }: PointCloudObject): string | undefined {
		const header = new TextDecoder().decode(pointCloud.subarray(0, PCD_HEADER_BYTES))
		return POINTS_LINE.exec(header)?.[1]
	}
</script>

{#if objects.length === 0}
	<ReadoutRow
		label="Objects"
		value={undefined}
	/>
{:else}
	<ul
		aria-label="Objects"
		class="flex flex-col gap-2"
	>
		{#each objects as object, index (index)}
			{@const name = `Object ${String(index + 1)}`}
			<li class="flex min-w-0 flex-col gap-1">
				<ReadoutRow
					label={name}
					value={countPoints(object)}
					suffix="points"
				>
					{#if withPreview}
						<ObjectPreviewDialog
							{object}
							{name}
						/>
					{/if}
				</ReadoutRow>
				{#if object.geometries && object.geometries.geometries.length > 0}
					<Folder title="Geometries">
						<GeometryDetails geometries={object.geometries} />
					</Folder>
				{/if}
			</li>
		{/each}
	</ul>
{/if}
