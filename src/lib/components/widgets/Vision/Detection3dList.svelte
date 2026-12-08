<!--
@component
Lists 3D detections. Each is a tree of transforms, root first: a row names the transform's frame and
the frame it is posed in, and a transform that carries a physical object lists its geometry.
-->
<script lang="ts">
	import type { Detection3D } from '@viamrobotics/sdk'

	import { Folder } from '@viamrobotics/prime-controls'
	import { GeometriesInFrame } from '@viamrobotics/sdk'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'

	import { MISSING_VALUE } from '../../missing-value'
	import GeometryDetails from './GeometryDetails.svelte'

	interface Props {
		detections: Detection3D[]
	}

	const { detections }: Props = $props()
</script>

{#if detections.length === 0}
	<ReadoutRow
		label="3D detections"
		value={undefined}
	/>
{:else}
	<ul
		aria-label="3D detections"
		class="flex flex-col gap-2"
	>
		{#each detections as detection, index (index)}
			<li class="flex min-w-0 flex-col gap-1">
				<Folder title="3D detection {String(index + 1)}">
					<ul class="flex flex-col gap-1">
						{#each detection.transforms as transform, place (place)}
							{@const parentFrame = transform.poseInObserverFrame?.referenceFrame}
							<li class="flex min-w-0 flex-col gap-1">
								<ReadoutRow
									label={transform.referenceFrame || MISSING_VALUE}
									value={parentFrame || undefined}
								/>
								{#if transform.physicalObject}
									<GeometryDetails
										geometries={new GeometriesInFrame({
											referenceFrame: transform.referenceFrame,
											geometries: [transform.physicalObject],
										})}
									/>
								{/if}
							</li>
						{/each}
					</ul>
				</Folder>
			</li>
		{/each}
	</ul>
{/if}
