<!--
@component
Shows the end effector pose in the arm's own frame, read with `getEndPosition`. It joins no conflict group and is a query, so it stays live while a move is in flight. It polls, and the refresh controls pause it or read once.
-->
<script lang="ts">
	import { ArmClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import AxisReadout from '#lib/components/AxisReadout.svelte'
	import CopyButton from '#lib/components/CopyButton.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { formatNumeric } from '#lib/format.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const instanceId = $props.id()
	const positionLabelId = `${instanceId}-position`
	const orientationLabelId = `${instanceId}-orientation`

	const client = createResourceClient(
		ArmClient,
		() => partID,
		() => resourceName
	)

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'arm/getEndPosition'
	)

	const query = createResourceQuery(client, 'getEndPosition', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const pose = $derived(query.data)

	function formatOrUndefined(value: number | undefined) {
		return value === undefined ? undefined : formatNumeric(value)
	}

	const positionCells = $derived([
		{ label: 'X', value: formatOrUndefined(pose?.x) },
		{ label: 'Y', value: formatOrUndefined(pose?.y) },
		{ label: 'Z', value: formatOrUndefined(pose?.z) },
	])

	const orientationCells = $derived([
		{ label: 'OX', value: formatOrUndefined(pose?.oX) },
		{ label: 'OY', value: formatOrUndefined(pose?.oY) },
		{ label: 'OZ', value: formatOrUndefined(pose?.oZ) },
	])

	const copyData = $derived(
		pose
			? JSON.stringify({
					x: pose.x,
					y: pose.y,
					z: pose.z,
					oX: pose.oX,
					oY: pose.oY,
					oZ: pose.oZ,
					theta: pose.theta,
				})
			: ''
	)
</script>

<ApiSection
	class="min-w-0 grow flex-col gap-2"
	method="GetEndPosition"
	api={ResourceTriplets.Arm}
	queries={[query]}
>
	<div class="flex min-w-0 flex-col gap-2">
		<div class="flex min-w-0 flex-col gap-1">
			<!-- The height of the copy button, so the first read moves nothing when it arrives. -->
			<div class="flex h-6 items-center gap-1">
				<span
					id={positionLabelId}
					class="control-label min-w-0 flex-1 truncate"
				>
					Position (mm)
				</span>
				{#if pose}
					<CopyButton data={copyData} />
				{/if}
			</div>
			<div
				aria-labelledby={positionLabelId}
				class="grid grid-cols-3 gap-1"
				role="group"
			>
				{#each positionCells as cell (cell.label)}
					<AxisReadout
						label={cell.label}
						value={cell.value}
					/>
				{/each}
			</div>
		</div>

		<div class="@container flex min-w-0 flex-col gap-1">
			<span
				id={orientationLabelId}
				class="control-label"
			>
				Orientation
			</span>
			<!-- Theta takes its own row until it fits beside the others with "-179.99 °". -->
			<div
				aria-labelledby={orientationLabelId}
				class="grid grid-cols-3 gap-1 @min-[21.5rem]:grid-cols-[1fr_1fr_1fr_1.25fr]"
				role="group"
			>
				{#each orientationCells as cell (cell.label)}
					<AxisReadout
						label={cell.label}
						value={cell.value}
					/>
				{/each}
				<div class="col-span-3 grid @min-[21.5rem]:col-span-1">
					<AxisReadout
						label="θ"
						value={formatOrUndefined(pose?.theta)}
						suffix="°"
					/>
				</div>
			</div>
		</div>
	</div>
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[query]}
		/>
	</div>
</ApiSection>
