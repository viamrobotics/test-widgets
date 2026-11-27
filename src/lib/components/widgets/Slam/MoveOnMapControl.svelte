<script lang="ts">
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

	import MoveOnMap from './MoveOnMap.svelte'
	import { DEFAULT_MOTION_NAME, useSlamState } from './slam-state.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const MM_PER_M = 1000

	const { moveOnMap: moveOnMapGuard, moveTarget } = untrack(() =>
		useSlamState(partID, resourceName)
	)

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

	const isWaitingForPosition = $derived.by(() => {
		const { data, isError } = propertiesQuery
		if (data === undefined) return !isError
		return !data.cloudSlam && positionQuery.data === undefined && !positionQuery.isError
	})

	// Although this is a SLAM widget, MoveOnMap is a motion service call. The user names the
	// motion service, typically "builtin".
	const motionClient = createResourceClient(
		MotionClient,
		() => partID,
		() => moveTarget.motionName || DEFAULT_MOTION_NAME
	)

	const moveOnMapMutation = createResourceMutation(motionClient, 'moveOnMap')
	const stopPlanMutation = createResourceMutation(motionClient, 'stopPlan')

	const base = $derived({
		name: moveTarget.baseName,
		namespace: 'rdk',
		type: 'component',
		subtype: 'base',
		localName: '',
		remotePath: [],
	})

	// MoveOnMap goes to the user chosen position, but it maintains the current orientation of the
	// base. Cloud SLAM has no position to read, so the move keeps the pose's default orientation.
	const readCurrentOrientation = async () => {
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

	let lastFailedAction = $state<'Move on map' | 'Stop'>()

	const moveOnMap = (destination: { x: number; y: number }, planDeviationM: number | undefined) => {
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
					x: destination.x * MM_PER_M,
					y: destination.y * MM_PER_M,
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

	const stopPlan = () => {
		lastFailedAction = undefined
		stopPlanMutation.mutate([base.name], {
			onError: () => {
				lastFailedAction = 'Stop'
			},
		})
	}

	const statusText = $derived.by(() => {
		if (lastFailedAction !== undefined) return `${lastFailedAction} failed`
		return moveOnMapGuard.isBusy ? 'Moving on map.' : ''
	})

	const sectionErrors = useSectionErrors(() => ({
		queries: [propertiesQuery, positionQuery],
		mutations: [moveOnMapMutation, stopPlanMutation],
	}))
</script>

<ControlSection
	title="Move on map"
	{sectionErrors}
	class="flex-col gap-2"
>
	<Section.Body>
		<div class="field-grid w-full max-w-80 gap-y-2">
			<TextField
				label="Base name"
				bind:value={moveTarget.baseName}
			/>
			<TextField
				label="Motion name"
				placeholder={DEFAULT_MOTION_NAME}
				bind:value={moveTarget.motionName}
			/>
			<MoveOnMap
				bind:x={moveTarget.destinationX}
				bind:y={moveTarget.destinationY}
				{moveOnMap}
				{stopPlan}
				isMoving={moveOnMapGuard.isBusy}
				{isWaitingForPosition}
				{statusText}
			/>
		</div>
	</Section.Body>
</ControlSection>
