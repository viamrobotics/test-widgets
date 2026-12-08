<script lang="ts">
	import type { GeometriesInFrame, Geometry } from '@viamrobotics/sdk'

	import { Folder } from '@viamrobotics/prime-controls'

	import { MISSING_VALUE } from '../../missing-value'
	import { type Group } from './geometry-details.ts'

	interface Props {
		geometries: GeometriesInFrame
	}

	const { geometries }: Props = $props()

	const id = $props.id()

	function formatNumber(value: number | undefined): string {
		if (value === undefined) return MISSING_VALUE
		return value.toFixed(3)
	}

	function formatGeometryLabel(geometry: Geometry, index: number): string {
		const typeCase = geometry.geometryType.case ?? 'unknown'
		if (geometry.label) {
			return `${geometry.label} (${typeCase})`
		}

		return `${typeCase} ${index}`
	}

	function buildShapeGroups(geometry: Geometry): Group[] {
		const { geometryType } = geometry

		switch (geometryType.case) {
			case 'box': {
				const dims = geometryType.value.dimsMm
				return [
					{
						label: 'Dimensions',
						unit: 'mm',
						cells: [
							{ tag: 'X', value: formatNumber(dims?.x) },
							{ tag: 'Y', value: formatNumber(dims?.y) },
							{ tag: 'Z', value: formatNumber(dims?.z) },
						],
					},
				]
			}
			case 'sphere': {
				return [
					{
						label: 'Radius',
						unit: 'mm',
						cells: [{ tag: 'R', value: formatNumber(geometryType.value.radiusMm) }],
					},
				]
			}
			case 'capsule': {
				const capsule = geometryType.value
				return [
					{
						label: 'Capsule',
						unit: 'mm',
						cells: [
							{ tag: 'Radius', value: formatNumber(capsule.radiusMm) },
							{ tag: 'Length', value: formatNumber(capsule.lengthMm) },
						],
					},
				]
			}
			default: {
				return []
			}
		}
	}

	function buildGroups(geometry: Geometry): Group[] {
		const { center } = geometry
		const groups = buildShapeGroups(geometry)
		if (!center) return groups
		return [
			...groups,
			{
				label: 'Position',
				unit: 'mm',
				cells: [
					{ tag: 'X', value: formatNumber(center.x) },
					{ tag: 'Y', value: formatNumber(center.y) },
					{ tag: 'Z', value: formatNumber(center.z) },
				],
			},
			{
				label: 'Rotation',
				unit: '°',
				cells: [{ tag: 'θ', value: formatNumber(center.theta) }],
			},
		]
	}
</script>

<div class="flex flex-col gap-2">
	{#each geometries.geometries as geometry, index (`${index}:${geometry.label}`)}
		<Folder
			title={formatGeometryLabel(geometry, index)}
			open={index === 0}
		>
			<div class="flex flex-col gap-2">
				{#each buildGroups(geometry) as group (group.label)}
					<div
						aria-label={group.label}
						class="flex flex-col gap-1"
						role="group"
					>
						<span class="control-label">{group.label}</span>
						<div class="grid min-w-0 grid-cols-3 gap-1">
							{#each group.cells as cell (cell.tag)}
								<div class="flex min-w-0 flex-col gap-1">
									<span
										id="{id}-{index}-{group.label}-{cell.tag}"
										class="control-label truncate"
									>
										{cell.tag}
									</span>
									<span
										aria-labelledby="{id}-{index}-{group.label}-{cell.tag}"
										class="readout font-roboto-mono"
										role="group"
									>
										<span class="readout-value">{cell.value}</span>
										<span class="readout-suffix">{group.unit}</span>
									</span>
								</div>
							{/each}
						</div>
					</div>
				{/each}
			</div>
		</Folder>
	{/each}

	{#if geometries.referenceFrame}
		<p class="text-subtle-2 text-xs">
			Reference frame: <span class="font-roboto-mono">{geometries.referenceFrame}</span>
		</p>
	{/if}
</div>
