<!--
@component
Edits a set of joint angles and sends them with `moveToJointPositions`. It starts from the live angles read with `getJointPositions`, and it limits each field to the range from `getKinematics`, so it needs an arm that reports its kinematics. It is in the motion group, so while one move is in flight the other members are disabled and a press is dropped, never queued. A move from any member of the group locks the editor.
-->
<script lang="ts">
	import { ArmClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { JogDroppedError } from '#lib/components/jog-dropped-error.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useArmState } from './arm-state'
	import { collectJointPositionLimits, kinematicsOf } from './joint-position-limits'
	import MoveToJointPositions from './MoveToJointPositions.svelte'
	import { useArmMotionTracking } from './useArmMotionTracking.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		ArmClient,
		() => partID,
		() => resourceName
	)

	const { motion: motionGuard, holdCancel } = untrack(() => useArmState(partID, resourceName))

	const moveToJointPosMutation = createResourceMutation(client, 'moveToJointPositions')

	// A move from any widget in the motion group locks the editor, the same as this widget's own.
	const motionTracking = useArmMotionTracking(client, {
		isMovePending: () => motionGuard.isBusy,
		refetchPosition: () => jointPositionsQuery.refetch(),
	})

	const jointPositionsQuery = createResourceQuery(client, 'getJointPositions', () => ({
		refetchInterval: motionTracking.refetchInterval,
	}))

	// The kinematics do not change while the arm runs, so they are read once.
	const kinematicsQuery = createResourceQuery(client, 'getKinematics', {
		refetchInterval: false,
	})

	// The editors read a rejection as a failed move, except a `JogDroppedError`, which the jogging rows read as not sent.
	async function moveToJointPositions(jointPositionsList: number[]) {
		const outcome = await motionGuard.run(() =>
			moveToJointPosMutation.mutateAsync([jointPositionsList])
		)

		if (outcome === undefined) throw new JogDroppedError('arm')
		if (outcome !== 'succeeded') {
			throw new Error('The arm did not move to the joint positions.')
		}
	}

	const jointLimitsDegrees = $derived(
		kinematicsQuery.data ? collectJointPositionLimits(kinematicsOf(kinematicsQuery.data)) : []
	)
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="MoveToJointPositions"
	api={ResourceTriplets.Arm}
	queries={[jointPositionsQuery, kinematicsQuery]}
	mutations={[moveToJointPosMutation]}
>
	{#if jointPositionsQuery.data}
		<MoveToJointPositions
			positions={jointPositionsQuery.data.values}
			{moveToJointPositions}
			{jointLimitsDegrees}
			{holdCancel}
			isMoving={motionTracking.isTracking}
		/>
	{/if}
</ApiSection>
