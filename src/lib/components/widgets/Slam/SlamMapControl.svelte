<!--
@component
Draws the SLAM service's 2D map with the base's pose and its current plan, using `getPointCloudMap`, `getPosition`, and `getProperties`, and the motion service's `getPlan`. A click on the map sets the destination that `Slam.MoveOnMap` reads through the shared page state. It is a read, so it joins no conflict group. It shows a Cloud SLAM notice in place of the map when the service uses Cloud SLAM, and it draws a plan only for the base that `Slam.MoveOnMap` names. It takes no config props.
-->
<script
	module
	lang="ts"
>
	import { WIDTH_CLASS_PX } from '#lib/widget-size.js'

	// getPlan's second argument: fetch only the latest plan, not the whole replan history.
	const LAST_PLAN_ONLY = true

	const BASE_COMPONENT_NAME_PREFIX = 'rdk:component:base/'
	const CLICK_PRECISION_DIGITS = 5
	// From the registry's 2xl container width up, the legend starts collapsed.
	const LEGEND_COLLAPSE_MIN_WIDTH_PX = WIDTH_CLASS_PX['2xl']
</script>

<script lang="ts">
	import { Banner, Progress } from '@viamrobotics/prime-ui'
	import { motionApi, MotionClient, slamApi, SlamClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ConnectionStatus from '#lib/components/ConnectionStatus.svelte'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import {
		createRefetchIntervalStore,
		RefetchIntervals,
	} from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import SlamMap2D from '#lib/components/Slam/map2d/index.svelte'
	import { untrack } from 'svelte'
	import { Vector2, type Vector3 } from 'three'

	import { MILLIMETERS_PER_METER } from '../../length-units'
	import CloudSlamNotice from './CloudSlamNotice.svelte'
	import { DEFAULT_MOTION_NAME, useSlamState } from './slam-state.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'slam',
		RefetchIntervals.FIVE_SEC
	)

	const slamClient = createResourceClient(
		SlamClient,
		() => partID,
		() => resourceName
	)

	const propertiesQuery = createResourceQuery(slamClient, 'getProperties', {
		refetchInterval: false,
	})

	const positionQuery = createResourceQuery(slamClient, 'getPosition', () => ({
		enabled: propertiesQuery.data?.cloudSlam === false,
		refetchInterval: refetchInterval.current,
	}))

	const pointCloudMapQuery = createResourceQuery(slamClient, 'getPointCloudMap', () => ({
		enabled: propertiesQuery.data?.cloudSlam === false,
		refetchInterval:
			propertiesQuery.data?.mappingMode === slamApi.MappingMode.LOCALIZE_ONLY
				? false
				: refetchInterval.current,
	}))

	// The base and motion service MoveOnMap names, and the destination a click sets for it.
	const { moveTarget } = untrack(() => useSlamState(partID, resourceName))

	const sectionErrors = useSectionErrors(() => ({
		queries: [propertiesQuery, positionQuery, pointCloudMapQuery],
	}))

	function measureLegendStart(element: HTMLElement) {
		legendStartsOpen = element.clientWidth < LEGEND_COLLAPSE_MIN_WIDTH_PX
	}

	const motionClient = createResourceClient(
		MotionClient,
		() => partID,
		() => moveTarget.motionName || DEFAULT_MOTION_NAME
	)

	// The map doesn't show an error or loading state for rendering the motion plan
	// so wire up the createResourceQuery here and thread down the plan if it exists
	const planQuery = createResourceQuery(
		motionClient,
		'getPlan',
		() => [moveTarget.baseName, LAST_PLAN_ONLY] as const,
		() => ({
			// No base is named until the person types one in MoveOnMap, and there is no plan to read.
			enabled: moveTarget.baseName !== '',
			refetchInterval: refetchInterval.current,
		})
	)

	// Read once when the map mounts, so a later resize never fights the person's toggle.
	let legendStartsOpen = $state<boolean>()

	const motionPath = $derived(
		planQuery.data?.currentPlanWithStatus?.status?.state === motionApi.PlanState.IN_PROGRESS
			? new Float32Array(
					(planQuery.data.currentPlanWithStatus.plan?.steps ?? [])
						// A step is keyed by the fully qualified name of the component it moves.
						.map((step) => step.step[`${BASE_COMPONENT_NAME_PREFIX}${moveTarget.baseName}`]?.pose)
						// Path is returned in millimeters, but the map uses meters
						.flatMap((pose) =>
							pose ? [pose.x / MILLIMETERS_PER_METER, pose.y / MILLIMETERS_PER_METER] : []
						)
				)
			: undefined
	)

	function onclick(value: Vector3) {
		moveTarget.destinationX = Number.parseFloat(value.x.toFixed(CLICK_PRECISION_DIGITS))
		moveTarget.destinationY = Number.parseFloat(value.y.toFixed(CLICK_PRECISION_DIGITS))
	}

	const mapDestination = $derived(
		moveTarget.destinationX !== undefined && moveTarget.destinationY !== undefined
			? new Vector2(moveTarget.destinationX, moveTarget.destinationY)
			: undefined
	)
</script>

{#snippet map()}
	<div
		aria-label="2D map"
		class="relative aspect-square w-full"
		role="group"
		{@attach measureLegendStart}
	>
		{#if positionQuery.data?.pose !== undefined && pointCloudMapQuery.data !== undefined && legendStartsOpen !== undefined}
			<SlamMap2D
				pointcloud={pointCloudMapQuery.data}
				basePose={{
					// Position is returned in millimeters, but the map uses meters
					x: positionQuery.data.pose.x / MILLIMETERS_PER_METER,
					y: positionQuery.data.pose.y / MILLIMETERS_PER_METER,
					theta: positionQuery.data.pose.theta,
				}}
				{motionPath}
				destination={mapDestination}
				helpers={true}
				legendOpen={legendStartsOpen}
				{onclick}
			/>
		{:else if propertiesQuery.isError}
			<div class="bg-light grid size-full place-content-center p-2">
				<Banner variant="danger">
					<Banner.Title>Could not read the SLAM properties</Banner.Title>
					<Banner.Actions>
						<button
							class="button button-dark button-compact"
							type="button"
							onclick={() => void propertiesQuery.refetch()}
						>
							Retry
						</button>
					</Banner.Actions>
				</Banner>
			</div>
		{:else}
			<div class="bg-light grid size-full place-content-center">
				<Progress
					label="Loading map"
					class="w-48"
				/>
			</div>
		{/if}
	</div>
{/snippet}

<ControlSection
	title="Map"
	class="@container w-full min-w-0 flex-col"
	{sectionErrors}
	headingClass="pb-1"
>
	<Section.Body>
		<ConnectionStatus {partID}>
			{#snippet connected()}
				<div class="flex w-full min-w-0 flex-col">
					{#if propertiesQuery.data?.cloudSlam}
						<CloudSlamNotice />
					{:else}
						{@render map()}
					{/if}

					<div class="w-58 max-w-full pt-2">
						<RefetchController
							{refetchInterval}
							queries={[positionQuery, pointCloudMapQuery]}
						/>
					</div>
				</div>
			{/snippet}
		</ConnectionStatus>
	</Section.Body>
</ControlSection>
