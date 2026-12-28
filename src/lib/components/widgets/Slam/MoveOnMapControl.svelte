<!--
@component
Moves a base to an end position on the map through a motion service, using `moveOnMap` and `stopPlan`, and reads the current orientation with `getPosition` so the base keeps it. Execute is in the move-on-map conflict group, so a second Execute while one is in flight is dropped and never queued. Stop is in no group and always sends. It shares the base name, the motion service name, and the destination with `Slam.Map` through the page state, so a click on the map fills the end position. It takes no config props, and it needs the named base and a motion service, which is the builtin one when the name is empty.
-->
<script lang="ts">
	import type { MapPoint } from '#lib/components/Slam/map2d/map-pose.js'

	import { TextField } from '@viamrobotics/prime-controls'
	import { MotionClient, MotionConfiguration, SlamClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import { untrack } from 'svelte'

	import { MILLIMETERS_PER_METER } from '../../length-units'
	import MoveOnMap from './MoveOnMap.svelte'
	import { DEFAULT_MOTION_NAME, useSlamState } from './slam-state.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const slamClient = createResourceClient(
		SlamClient,
		() => partID,
		() => resourceName
	)

	const propertiesQuery = createResourceQuery(slamClient, 'getProperties', {
		refetchInterval: false,
	})

	// Read once, so Execute is held back until the base's orientation is known. Execute reads it
	// again, so the move keeps the orientation the base has when the person presses it.
	const positionQuery = createResourceQuery(slamClient, 'getPosition', () => ({
		enabled: propertiesQuery.data?.cloudSlam === false,
		refetchInterval: false,
	}))

	const { moveOnMap: moveOnMapGuard, moveTarget } = untrack(() =>
		useSlamState(partID, resourceName)
	)

	// Although this is a SLAM widget, MoveOnMap is a motion service call. The user names the
	// motion service, typically "builtin".
	const motionClient = createResourceClient(
		MotionClient,
		() => partID,
		() => moveTarget.motionName || DEFAULT_MOTION_NAME
	)

	const moveOnMapMutation = createResourceMutation(motionClient, 'moveOnMap')
	const stopPlanMutation = createResourceMutation(motionClient, 'stopPlan')

	const sectionErrors = useSectionErrors(() => ({
		queries: [propertiesQuery, positionQuery],
		mutations: [moveOnMapMutation, stopPlanMutation],
	}))

	let lastFailedAction = $state<'Move on map' | 'Stop'>()

	const isWaitingForPosition = $derived.by(() => {
		const { data, isError } = propertiesQuery
		if (data === undefined) return !isError
		return !data.cloudSlam && positionQuery.data === undefined && !positionQuery.isError
	})

	const base = $derived({
		name: moveTarget.baseName,
		namespace: 'rdk',
		type: 'component',
		subtype: 'base',
		localName: '',
		remotePath: [],
	})

	const statusText = $derived.by(() => {
		if (lastFailedAction !== undefined) return `${lastFailedAction} failed`
		return moveOnMapGuard.isBusy ? 'Moving on map.' : ''
	})

	// MoveOnMap goes to the user chosen position, but it maintains the current orientation of the
	// base. Cloud SLAM has no position to read, so the move keeps the pose's default orientation.
	async function readCurrentOrientation() {
		if (propertiesQuery.data?.cloudSlam === true) return { oX: 0, oY: 0, oZ: 1, theta: 0 }
		const result = await positionQuery.refetch()
		if (result.isError) throw result.error
		const pose = result.data?.pose
		return {
			oX: pose?.oX ?? 0,
			oY: pose?.oY ?? 0,
			oZ: pose?.oZ ?? 1,
			theta: pose?.theta ?? 0,
		}
	}

	function moveOnMap(destination: MapPoint, planDeviationM: number | undefined) {
		const motionConfiguration: [MotionConfiguration] | [] =
			planDeviationM === undefined
				? []
				: [
						new MotionConfiguration({
							planDeviationM,
						}),
					]

		// A press while a move is in flight is dropped, and must not clear that move's status.
		if (moveOnMapGuard.isBusy) return
		lastFailedAction = undefined
		const call = moveOnMapGuard.run(async () => {
			const orientation = await readCurrentOrientation()
			return moveOnMapMutation.mutateAsync([
				{
					// The motion client expects mm
					x: destination.x * MILLIMETERS_PER_METER,
					y: destination.y * MILLIMETERS_PER_METER,
					z: 0,
					...orientation,
				},
				base.name,
				slamClient.current?.name ?? '',
				...motionConfiguration,
			])
		})

		void call?.then((outcome) => {
			if (outcome === 'failed') lastFailedAction = 'Move on map'
		})
	}

	function stopPlan() {
		lastFailedAction = undefined
		stopPlanMutation.mutate([base.name], {
			onError: () => {
				lastFailedAction = 'Stop'
			},
		})
	}
</script>

<ControlSection
	title="Move on map"
	class="flex-col gap-2"
	{sectionErrors}
>
	<Section.Body>
		<div class="field-grid w-full max-w-80 gap-y-2">
			<TextField
				bind:value={moveTarget.baseName}
				label="Base name"
			/>
			<TextField
				bind:value={moveTarget.motionName}
				label="Motion name"
				placeholder={DEFAULT_MOTION_NAME}
			/>
			<MoveOnMap
				bind:x={moveTarget.destinationX}
				bind:y={moveTarget.destinationY}
				{moveOnMap}
				{stopPlan}
				isMoving={moveOnMapGuard.isBusy}
				{isWaitingForPosition}
				{statusText}
				isFailure={lastFailedAction !== undefined}
			/>
		</div>
	</Section.Body>
</ControlSection>
