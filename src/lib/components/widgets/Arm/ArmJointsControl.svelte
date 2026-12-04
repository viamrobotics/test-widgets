<script lang="ts">
	import type { JogDirection } from '#lib/components/jog-move.js'

	import { ArmClient, MotionClient, type RobotClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
		createRobotQuery,
		useResourceStatuses,
		useRobotClient,
	} from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import JogRow from '#lib/components/JogRow.svelte'
	import { pressAndHold } from '#lib/components/press-and-hold.js'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import {
		DEFAULT_JOG_QUEUE_TIMING,
		type JogRange,
		queuedTarget,
		useJogQueue,
	} from '#lib/components/useJogQueue.svelte.js'
	import { toError } from '#lib/to-error.js'
	import { untrack } from 'svelte'

	import type { JogPose } from './jog-pose-goal'

	import { createArmHome } from './arm-home.svelte'
	import { useArmState } from './arm-state.svelte'
	import ArmStepsFolder from './ArmStepsFolder.svelte'
	import { getJointPositionLimits, kinematicsOf } from './joint-position-limits'
	import { jointGoalMoveArgs } from './motion-jog-request'
	import { moveMotionServiceName } from './move-control-mode'
	import { useArmMotionTracking } from './use-arm-motion-tracking.svelte'
	import {
		type RunWhileHeldDriver,
		SEGMENTS_PER_EXECUTE,
		useSegmentedHold,
	} from './use-segmented-hold.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	type HeldControl = { kind: 'zero' } | { kind: 'home' }

	const BUILTIN_MOTION_SERVICE = 'builtin'
	const MANUAL_MODE_REFETCH_INTERVAL_MS = 1000
	const READOUT_DECIMALS = 2
	const DEGREES_UNIT = '°'
	const MANUAL_MODE_TEXT = 'Exit manual mode to move'
	const LOADING_LIMITS_TEXT = 'Waiting for the joint limits to load.'
	const BUSY_REASON = 'Wait for the move in flight to finish.'
	const NO_POSE_REASON = 'Wait for the arm pose to load.'
	const NO_POSITIONS_REASON = 'Wait for the joint positions to load.'
	const ZERO_LABEL = 'Zero'
	const HOME_LABEL = 'Home'

	const instanceId = $props.id()
	const manualModeHintId = `${instanceId}-manual-mode`

	const motionServices = useResourceStatuses(() => partID, 'motion')
	const motionServiceName = $derived(
		moveMotionServiceName(
			motionServices.current
				.map((service) => service.name?.name)
				.filter((name): name is string => name !== undefined)
		)
	)
	const isBuiltin = $derived(motionServiceName === BUILTIN_MOTION_SERVICE)

	const armClient = createResourceClient(
		ArmClient,
		() => partID,
		() => resourceName
	)
	const motionClient = createResourceClient(
		MotionClient,
		() => partID,
		() => motionServiceName ?? ''
	)
	const robotClient = useRobotClient(() => partID)

	const stopMutation = createResourceMutation(armClient, 'stop')

	const {
		motion: motionGuard,
		jogSteps: steps,
		holdCancel,
	} = untrack(() => useArmState(partID, resourceName))

	const hold = useSegmentedHold({
		guard: motionGuard,
		stop: () => stopMutation.mutateAsync([]),
		holdDelayMs: DEFAULT_JOG_QUEUE_TIMING.holdRepeatDelayMs,
		segmentsPerExecute: SEGMENTS_PER_EXECUTE,
	})

	$effect(() => () => {
		hold.release()
	})

	let jogFailure = $state<Error | undefined>()

	// Clicks and holds on a joint row add up to one move, sent once the row goes quiet.
	const queue = useJogQueue<number>({
		send: (targets) => moveJointsTo(targets),
	})

	$effect(() => queue.dispose)

	// Stop raises it, from wherever on the page it renders.
	$effect(() =>
		holdCancel.subscribe(() => {
			hold.cancel()
			queue.cancel()
		})
	)

	const motionTracking = useArmMotionTracking(armClient, {
		isMovePending: () => motionGuard.isBusy,
		refetchPosition: () => jointPositionsQuery.refetch(),
	})
	const refetchInterval = $derived(motionTracking.refetchInterval)

	const jointPositionsQuery = createResourceQuery(armClient, 'getJointPositions', () => ({
		refetchInterval,
	}))
	const kinematicsQuery = createResourceQuery(armClient, 'getKinematics', {
		refetchInterval: false,
	})
	const poseQuery = createRobotQuery(
		robotClient,
		'getPose',
		() => [resourceName, 'world', []] satisfies Parameters<RobotClient['getPose']>,
		() => ({ refetchInterval, enabled: isBuiltin })
	)
	const propertiesQuery = createResourceQuery(armClient, 'getProperties')
	const supportsManualMode = $derived(propertiesQuery.data?.supportManualMode === true)
	const manualModeQuery = createResourceQuery(armClient, 'getManualMode', () => ({
		refetchInterval: MANUAL_MODE_REFETCH_INTERVAL_MS,
		enabled: supportsManualMode,
	}))
	const isManualMode = $derived(manualModeQuery.data === true)

	$effect(() => {
		if (isManualMode) {
			untrack(() => {
				hold.cancel()
				queue.cancel()
			})
		}
	})

	const armHome = createArmHome(() => ({ partID, resourceName }))

	const jointLimits = $derived(
		kinematicsQuery.data ? getJointPositionLimits(kinematicsOf(kinematicsQuery.data)) : []
	)
	const jointDegrees: number[] | undefined = $derived(jointPositionsQuery.data?.values)
	const currentPose: JogPose | undefined = $derived(poseQuery.data?.pose)

	const sectionErrors = useSectionErrors(() => ({
		queries: [jointPositionsQuery, kinematicsQuery, poseQuery, propertiesQuery, manualModeQuery],
		mutations: [stopMutation, { error: hold.failure ?? null }, { error: jogFailure ?? null }],
	}))

	let pressedControl = $state.raw<HeldControl | undefined>()
	const heldControl = $derived(hold.phase === 'idle' ? undefined : pressedControl)

	const isMoveBlocked = $derived(isManualMode || currentPose === undefined)
	// A jog is clamped to the joint limits, so it waits until they are known.
	const isLoadingLimits = $derived(kinematicsQuery.data === undefined)
	const isJogBlocked = $derived(isMoveBlocked || isLoadingLimits)
	const isGroupBusy = $derived(motionGuard.isBusy || isJogBlocked)

	const jointLabel = (joint: number) => `Joint ${joint}`
	const formatDegrees = (value: number) => value.toFixed(READOUT_DECIMALS)

	const movingText = (control: HeldControl) =>
		`Moving to ${control.kind === 'zero' ? ZERO_LABEL : HOME_LABEL}`

	const jointEntries = $derived(
		(jointDegrees ?? [])
			.map((_, joint) => queue.entryFor(joint))
			.filter((entry) => entry !== undefined)
	)

	const jogStatusText = $derived.by(() => {
		const sending = jointEntries.find((entry) => entry.status === 'sending')
		if (sending !== undefined) {
			return `Moving ${jointLabel(sending.key)} to ${formatDegrees(queuedTarget(sending))}${DEGREES_UNIT}`
		}
		return jointEntries.some((entry) => entry.status === 'failed') ? 'Move failed' : ''
	})

	const statusText = $derived(heldControl === undefined ? jogStatusText : movingText(heldControl))

	const connectedMotionClient = () => {
		const client = motionClient.current
		if (client === undefined) {
			throw new Error('The motion service is not connected.')
		}
		return client
	}

	const moveToJointGoal = async (
		goal: readonly number[],
		pose: JogPose,
		signal: AbortSignal | undefined
	) => {
		const [destination, componentName, worldState, constraints, extra] = jointGoalMoveArgs({
			armName: resourceName,
			currentPose: pose,
			jointDegrees: goal,
		})
		const motion = connectedMotionClient()
		await motion.move(destination, componentName, worldState, constraints, extra, {
			...motion.callOptions,
			signal,
		})
	}

	// Rows not in `targets` keep their live angle. A press dropped while the group is busy moved nothing, so it fails.
	const moveJointsTo = async (targets: ReadonlyMap<number, number>) => {
		const start = jointDegrees
		const pose = currentPose
		if (start === undefined || pose === undefined) {
			throw new Error('The joint positions and the arm pose are not loaded.')
		}
		const goal = start.map((degrees, joint) => targets.get(joint) ?? degrees)
		jogFailure = undefined
		const outcome = await motionGuard.run(async () => {
			try {
				await moveToJointGoal(goal, pose, undefined)
			} catch (error) {
				jogFailure = toError(error)
				throw error
			}
		})
		if (outcome !== 'succeeded') {
			throw new Error('The arm did not move the joints.')
		}
	}

	const jointGoalDriver = (goal: readonly number[], pose: JogPose): RunWhileHeldDriver => ({
		kind: 'run-while-held',
		run: (signal) => moveToJointGoal(goal, pose, signal),
	})

	const rangeFor = (joint: number): JogRange => ({
		start: jointDegrees?.[joint] ?? 0,
		min: jointLimits.at(joint)?.minDegrees ?? Number.NEGATIVE_INFINITY,
		max: jointLimits.at(joint)?.maxDegrees ?? Number.POSITIVE_INFINITY,
	})

	const pressJoint = (joint: number, direction: JogDirection) => {
		if (jointDegrees === undefined || isJogBlocked) {
			return
		}
		const step = direction === 'decrease' ? -steps.jointDegrees : steps.jointDegrees
		queue.beginHold(joint, step, rangeFor(joint))
	}

	const seekJoint = (joint: number, target: number) => {
		if (jointDegrees === undefined || isJogBlocked) {
			return
		}
		queue.seek(joint, target, rangeFor(joint))
	}

	const pressGoal = (control: HeldControl, goal: readonly number[] | undefined) => {
		const pose = currentPose
		if (goal === undefined || pose === undefined || isMoveBlocked) {
			return
		}
		if (hold.press(jointGoalDriver(goal, pose))) {
			pressedControl = control
		}
	}

	const zeroGoal = () => jointDegrees?.map(() => 0)

	// Only the control whose press the engine took may end the hold, so a refused press never releases another's.
	const releaseIf = (isPressed: (control: HeldControl) => boolean) => {
		if (pressedControl !== undefined && isPressed(pressedControl)) {
			hold.release()
		}
	}

	// Why the joint rows are held back, when a hint below says so. Otherwise the row says the move is busy.
	const jogBlockedReason = $derived.by(() => {
		if (isManualMode) return MANUAL_MODE_TEXT
		if (isLoadingLimits) return LOADING_LIMITS_TEXT
		return undefined
	})

	const goalReason = (kind: HeldControl['kind']) => {
		if (isManualMode) return MANUAL_MODE_TEXT
		if (currentPose === undefined) return NO_POSE_REASON
		if (motionGuard.isBusy && heldControl?.kind !== kind) return BUSY_REASON
		return undefined
	}

	const jogMoveFor = (joint: number) => {
		const entry = queue.entryFor(joint)
		return entry && { target: queuedTarget(entry), status: entry.status }
	}

	const setHomeReason = $derived(jointDegrees === undefined ? NO_POSITIONS_REASON : undefined)

	const setCurrentAsHome = () => {
		if (jointDegrees !== undefined) {
			armHome.save(jointDegrees)
		}
	}
</script>

{#snippet goalButton(
	kind: 'zero' | 'home',
	label: string,
	goal: () => readonly number[] | undefined
)}
	{@const isHeld = heldControl?.kind === kind}
	{@const reason = goalReason(kind)}
	<HeldBack
		{reason}
		reasonId={isManualMode ? manualModeHintId : undefined}
	>
		{#snippet children(heldBack)}
			<button
				type="button"
				class="button button-xs touch-none"
				{...heldBack}
				{@attach pressAndHold({
					onPress: () => {
						if (goalReason(kind) === undefined) pressGoal({ kind }, goal())
					},
					onRelease: () => {
						releaseIf((control) => control.kind === kind)
					},
				})}
			>
				{label}
				{#if isHeld}
					<span
						class="progress-dots"
						aria-hidden="true"
					></span>
				{/if}
			</button>
		{/snippet}
	</HeldBack>
{/snippet}

<ControlSection
	title="Joints"
	{sectionErrors}
	class="grow flex-col gap-2"
>
	<Section.Body isLoading={sectionErrors.isLoading}>
		{#if isBuiltin}
			<div class="flex w-full min-w-0 flex-col gap-2">
				<div class="flex min-w-0 flex-col gap-2">
					<div
						role="group"
						aria-label="Joints"
						class="field-grid min-w-0 gap-y-1"
					>
						{#each jointDegrees ?? [] as degrees, joint (joint)}
							<JogRow
								label={jointLabel(joint)}
								value={degrees}
								formatValue={formatDegrees}
								unit={DEGREES_UNIT}
								step={steps.jointDegrees}
								min={jointLimits.at(joint)?.minDegrees}
								max={jointLimits.at(joint)?.maxDegrees}
								isBusy={isGroupBusy}
								move={jogMoveFor(joint)}
								blockedReason={jogBlockedReason}
								onPress={(direction) => {
									pressJoint(joint, direction)
								}}
								onRelease={queue.endHold}
								onSeek={(target) => {
									seekJoint(joint, target)
								}}
								onSeekEnd={() => {
									queue.endSeek(joint)
								}}
							/>
						{/each}
					</div>
					<div class="flex flex-wrap items-center gap-1.5">
						{@render goalButton('zero', ZERO_LABEL, zeroGoal)}
						{#if armHome.jointDegrees !== undefined}
							{@render goalButton('home', HOME_LABEL, () => armHome.jointDegrees)}
						{/if}
						<HeldBack reason={setHomeReason}>
							{#snippet children(heldBack)}
								<button
									type="button"
									class="button button-xs"
									{...heldBack}
									onclick={() => {
										if (setHomeReason === undefined) setCurrentAsHome()
									}}
								>
									Set current as home
								</button>
							{/snippet}
						</HeldBack>
						<span class="text-subtle-2 text-xs">Press and hold</span>
					</div>
				</div>
				{#if isManualMode}
					<p
						id={manualModeHintId}
						class="text-subtle-1 text-xs"
					>
						{MANUAL_MODE_TEXT}
					</p>
				{:else if isLoadingLimits}
					<p class="text-subtle-1 text-xs">
						{LOADING_LIMITS_TEXT}
					</p>
				{/if}
				<StatusLine text={statusText} />
				<ArmStepsFolder
					{steps}
					fields={['joint']}
				/>
			</div>
		{:else}
			<Section.Text>Joint jogging needs the builtin motion service.</Section.Text>
		{/if}
	</Section.Body>
</ControlSection>
