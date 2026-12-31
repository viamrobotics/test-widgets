<script
	lang="ts"
	module
>
	const DIRECT_UNSUPPORTED_REASON = 'This arm reports no cartesian commands.'
</script>

<script lang="ts">
	import { Select, ToggleButtons } from '@viamrobotics/prime-controls'
	import { Banner } from '@viamrobotics/prime-ui'
	import { ArmClient, MotionClient, type Pose, type RobotClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
		createRobotQuery,
		useResourceStatuses,
		useRobotClient,
	} from '@viamrobotics/svelte-sdk'
	import { createArmMoveEstimator } from '@viamrobotics/visualization/lib'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useArmState } from './arm-state'
	import {
		canPlanMotion,
		motionServiceOptions,
		type MoveControlMode,
		moveMotionServiceName,
	} from './move-control-mode'
	import MoveToPosition from './MoveToPosition.svelte'
	import { useArmMotionTracking } from './useArmMotionTracking.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const controlId = $props.id()
	const directReasonId = `${controlId}-direct-reason`

	const { motion: motionGuard } = untrack(() => useArmState(partID, resourceName))

	const motionServices = useResourceStatuses(() => partID, 'motion')
	const robotClient = useRobotClient(() => partID)
	// Read once. The machine watcher refetches it when the config changes, and a timer per widget
	// would fetch a large frame system once for each widget on the page.
	const frameSystemQuery = createRobotQuery(robotClient, 'frameSystemConfig', {
		refetchInterval: false,
		staleTime: Infinity,
	})

	const armClient = createResourceClient(
		ArmClient,
		() => partID,
		() => resourceName
	)

	// An arm that reports it cannot take direct cartesian commands can only be
	// moved through the motion service, so lock the toggle onto that mode.
	const propertiesQuery = createResourceQuery(armClient, 'getProperties')

	let userChoice = $state<MoveControlMode>()
	let userServiceChoice = $state<string>()
	let hasFailed = $state(false)

	const motionServiceNames = $derived(
		motionServices.current
			.map((service) => service.name?.name)
			.filter((name): name is string => name !== undefined)
	)

	const frameSystem = $derived(frameSystemQuery.data)
	const hasMotionService = $derived(motionServiceNames.length > 0)
	const motionAvailable = $derived(
		frameSystem !== undefined && canPlanMotion(motionServiceNames, frameSystem, resourceName)
	)

	const cartesianUnsupported = $derived(propertiesQuery.data?.supportCartesianCommands === false)
	const preferredMode = $derived<MoveControlMode>(
		motionAvailable ? (userChoice ?? 'motion') : 'direct'
	)

	const mode = $derived<MoveControlMode>(cartesianUnsupported ? 'motion' : preferredMode)

	const isPickListed = $derived(
		userServiceChoice !== undefined && motionServiceNames.includes(userServiceChoice)
	)

	const activeMotionServiceName = $derived(
		isPickListed ? userServiceChoice : moveMotionServiceName(motionServiceNames)
	)

	const serviceOptions = $derived(motionServiceOptions(motionServiceNames))
	const showServiceSelect = $derived(mode === 'motion' && serviceOptions.length > 1)

	const motionClient = createResourceClient(
		MotionClient,
		() => partID,
		() => activeMotionServiceName ?? ''
	)

	const moveMutation = createResourceMutation(motionClient, 'move')
	const moveToPosMutation = createResourceMutation(armClient, 'moveToPosition')
	const activeMutation = $derived(mode === 'motion' ? moveMutation : moveToPosMutation)

	// A move from any widget in the motion group locks the editor, the same as this widget's own.
	const motionTracking = useArmMotionTracking(armClient, {
		isMovePending: () => motionGuard.isBusy,
		refetchPosition: () => {
			if (moveEstimator !== undefined) void jointPositionsQuery.refetch()
			return activeQuery.refetch()
		},
	})

	const refetchInterval = $derived(motionTracking.refetchInterval)

	const poseQuery = createRobotQuery(
		robotClient,
		'getPose',
		() => [resourceName, 'world', []] satisfies Parameters<RobotClient['getPose']>,
		() => ({ refetchInterval, enabled: mode === 'motion' })
	)

	const endPositionQuery = createResourceQuery(armClient, 'getEndPosition', () => ({
		refetchInterval,
		enabled: mode === 'direct',
	}))

	// The move caution's own reads. An arm that answers neither can still move, so a failure here only
	// leaves the caution out.
	const kinematicModelQuery = createResourceQuery(armClient, 'getKinematicModel', {
		refetchInterval: false,
	})
	const moveEstimator = $derived(
		kinematicModelQuery.data ? createArmMoveEstimator(kinematicModelQuery.data) : undefined
	)
	const jointPositionsQuery = createResourceQuery(armClient, 'getJointPositions', () => ({
		refetchInterval,
		enabled: moveEstimator !== undefined,
	}))

	const activeQuery = $derived(mode === 'motion' ? poseQuery : endPositionQuery)
	const endPosition = $derived(mode === 'motion' ? poseQuery.data?.pose : endPositionQuery.data)

	const directHeldBackReason = $derived(
		cartesianUnsupported ? DIRECT_UNSUPPORTED_REASON : undefined
	)

	const serviceItems = $derived(serviceOptions.map((name) => ({ value: name, label: name })))

	// A pick that left the list is dropped for good, so it does not retake the pick on return.
	$effect(() => {
		if (userServiceChoice !== undefined && !isPickListed) {
			userServiceChoice = undefined
		}
	})

	function sendMove(position: Pose) {
		if (mode === 'motion') {
			return moveMutation.mutateAsync([{ referenceFrame: 'world', pose: position }, resourceName])
		}

		return moveToPosMutation.mutateAsync([position])
	}

	async function sendGuardedMove(position: Pose) {
		const outcome = await motionGuard.run(() => {
			hasFailed = false
			return sendMove(position)
		})

		if (outcome === 'failed') hasFailed = true
	}

	function moveToPosition(position: Pose) {
		void sendGuardedMove(position)
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="MoveToPosition"
	api={ResourceTriplets.Arm}
	queries={[frameSystemQuery, activeQuery]}
	mutations={[activeMutation]}
>
	{#if motionAvailable || showServiceSelect}
		<div class="field-grid gap-y-2">
			{#if motionAvailable}
				<ToggleButtons
					bind:value={
						() => mode,
						(next) => {
							if (next === 'direct' && cartesianUnsupported) return
							userChoice = next === 'motion' ? 'motion' : 'direct'
						}
					}
					label="Control mode"
					hint="Using a motion service will include motion planning and obstacle avoidance. Direct arm control will move the arm without any planning and regardless of obstacles."
				>
					<ToggleButtons.Item value="motion">Motion service</ToggleButtons.Item>
					<!-- No HeldBack here: its tooltip wrapper would split the segmented group. -->
					<ToggleButtons.Item
						value="direct"
						aria-disabled={directHeldBackReason === undefined ? undefined : true}
						aria-describedby={directHeldBackReason === undefined ? undefined : directReasonId}
					>
						Arm
					</ToggleButtons.Item>
				</ToggleButtons>
				{#if directHeldBackReason !== undefined}
					<span
						id={directReasonId}
						class="sr-only"
					>
						{directHeldBackReason}
					</span>
				{/if}
			{/if}
			{#if showServiceSelect}
				<Select
					bind:value={
						() => activeMotionServiceName ?? '',
						(next: string) => {
							userServiceChoice = next
						}
					}
					label="Motion service name"
					items={serviceItems}
				/>
			{/if}
		</div>
	{/if}
	{#if frameSystem !== undefined}
		<!-- A banner with only a description stays compact, though its text may wrap at card width. The no-frame case names the arm, so it takes the stacked layout. -->
		<Banner variant={mode === 'motion' ? 'info' : 'danger'}>
			{#if mode === 'motion'}
				<Banner.Description>
					Movement goes through motion planning and attempts to avoid obstacles.
				</Banner.Description>
			{:else if hasMotionService && !motionAvailable}
				<Banner.Title>No obstacle avoidance</Banner.Title>
				<Banner.Description>
					{resourceName} has no frame, so motion cannot plan for it.
				</Banner.Description>
			{:else}
				<Banner.Description>The arm will not avoid obstacles. Use with caution.</Banner.Description>
			{/if}
		</Banner>
	{/if}
	<!-- Re-seed the editor on a mode change: the two modes report the pose in different frames. -->
	{#key mode}
		{#if endPosition}
			<MoveToPosition
				{endPosition}
				{moveEstimator}
				jointPositions={jointPositionsQuery.isError ? undefined : jointPositionsQuery.data?.values}
				{moveToPosition}
				{hasFailed}
				isMoving={motionTracking.isTracking}
				hasReadFailed={activeQuery.isError}
				poseHeading={mode === 'motion' ? 'Pose in world frame' : 'Pose in arm frame'}
			/>
		{/if}
	{/key}
</ApiSection>
