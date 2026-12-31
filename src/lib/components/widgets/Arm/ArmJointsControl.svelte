<!--
@component
Moves one joint at a time, and offers moves to a zero position and to a saved home position. A joint move goes through the motion service's `move` as a pose goal built from the arm's current pose, so it needs the builtin motion service. It reads `getJointPositions` and `getKinematics`, and each jog is clamped to the joint limits, so it waits until the kinematics load. Presses on a joint add up and send as one move once the row goes quiet. It is in the motion group, so while one move is in flight the other members are disabled and a press is dropped, never queued. It reads the step sizes it shares with `Arm.Jog`, and it ends any hold when `Arm.Stop` is pressed, which calls `stop` on the arm. The home position is saved in the browser. The widget is held back while the arm is in manual mode.
-->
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
	import { JogDroppedError } from '#lib/components/jog-dropped-error.js'
	import JogRow from '#lib/components/JogRow.svelte'
	import { pressAndHold } from '#lib/components/press-and-hold.js'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import {
		DEFAULT_JOG_QUEUE_TIMING,
		jogMoveOf,
		type JogRange,
		queuedTarget,
		useJogQueue,
	} from '#lib/components/useJogQueue.svelte.js'
	import { toError } from '#lib/to-error.js'
	import { untrack } from 'svelte'

	import type { JogPose } from './jog-pose-goal'

	import { createArmHome } from './arm-home.svelte'
	import {
		BUILTIN_MOTION_SERVICE,
		BUSY_REASON,
		DEGREES_UNIT,
		type HeldControl,
		HOME_LABEL,
		LOADING_LIMITS_TEXT,
		NO_HOME_REASON,
		NO_POSE_REASON,
		NO_POSITIONS_REASON,
		ZERO_LABEL,
	} from './arm-joints-control'
	import { READOUT_DECIMALS } from './arm-readout-decimals'
	import { MANUAL_MODE_REFETCH_INTERVAL_MS } from './arm-refetch-intervals'
	import { useArmState } from './arm-state'
	import { MANUAL_MODE_TEXT, POSITION_UNREAD_REASON } from './arm-widget-reasons'
	import ArmStepsFolder from './ArmStepsFolder.svelte'
	import { collectJointPositionLimits, kinematicsOf } from './joint-position-limits'
	import { jointGoalMoveArgs } from './motion-jog-request'
	import { moveMotionServiceName } from './move-control-mode'
	import { useArmMotionTracking } from './useArmMotionTracking.svelte'
	import {
		type RunWhileHeldDriver,
		SEGMENTS_PER_EXECUTE,
		useSegmentedHold,
	} from './useSegmentedHold.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const instanceId = $props.id()
	const manualModeHintId = `${instanceId}-manual-mode`
	const holdWordsId = `${instanceId}-hold-words`

	const {
		motion: motionGuard,
		jogSteps: steps,
		holdCancel,
	} = untrack(() => useArmState(partID, resourceName))

	const motionServices = useResourceStatuses(() => partID, 'motion')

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

	const hold = useSegmentedHold({
		guard: motionGuard,
		holdDelayMs: DEFAULT_JOG_QUEUE_TIMING.holdRepeatDelayMs,
		segmentsPerExecute: SEGMENTS_PER_EXECUTE,
		stop: () => stopMutation.mutateAsync([]),
	})

	let jogFailure = $state<Error | undefined>()
	let pressedControl = $state.raw<HeldControl | undefined>()
	// The status line speaks for the newest action, so a failure of the other kind is out of date.
	let newestAction = $state<'hold' | 'jog'>()

	const motionServiceName = $derived(
		moveMotionServiceName(
			motionServices.current
				.map((service) => service.name?.name)
				.filter((name): name is string => name !== undefined)
		)
	)

	const isBuiltin = $derived(motionServiceName === BUILTIN_MOTION_SERVICE)

	// Clicks and holds on a joint row add up to one move, sent once the row goes quiet.
	const queue = useJogQueue<number>({
		send: (targets) => moveJointsTo(targets),
	})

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

	const armHome = createArmHome(() => ({ partID, resourceName }))

	const sectionErrors = useSectionErrors(() => ({
		queries: [jointPositionsQuery, kinematicsQuery, poseQuery, propertiesQuery, manualModeQuery],
		mutations: [stopMutation, { error: hold.failure ?? null }, { error: jogFailure ?? null }],
	}))

	const isManualMode = $derived(manualModeQuery.data === true)

	const jointLimits = $derived(
		kinematicsQuery.data ? collectJointPositionLimits(kinematicsOf(kinematicsQuery.data)) : []
	)

	const jointDegrees: number[] | undefined = $derived(jointPositionsQuery.data?.values)
	const currentPose: JogPose | undefined = $derived(poseQuery.data?.pose)
	const heldControl = $derived(hold.phase === 'idle' ? undefined : pressedControl)

	const isMoveBlocked = $derived(isManualMode || currentPose === undefined || poseQuery.isError)
	// A failed read keeps its last value, and a jog sends every joint from it.
	const hasReadFailed = $derived(jointPositionsQuery.isError || poseQuery.isError)
	// A jog is clamped to the joint limits, so it waits until they are known.
	const isLoadingLimits = $derived(kinematicsQuery.data === undefined)
	const isJogBlocked = $derived(isMoveBlocked || isLoadingLimits || hasReadFailed)
	const isGroupBusy = $derived(motionGuard.isBusy || isJogBlocked)

	const jointEntries = $derived(
		(jointDegrees ?? [])
			.map((_, joint) => queue.entryFor(joint))
			.filter((entry) => entry !== undefined)
	)

	const jogStatus = $derived.by(() => {
		const sending = jointEntries.find((entry) => entry.status === 'sending')
		if (sending !== undefined) {
			const target = `${formatDegrees(queuedTarget(sending))}${DEGREES_UNIT}`
			return { text: `Moving ${jointLabel(sending.key)} to ${target}`, isFailure: false }
		}

		const hasFailed = jointEntries.some((entry) => entry.status === 'failed')
		return { text: hasFailed ? 'Move failed' : '', isFailure: hasFailed }
	})

	const holdStatus = $derived.by(() => {
		if (heldControl !== undefined) return { text: movingText(heldControl), isFailure: false }
		if (pressedControl === undefined || hold.failure === undefined) {
			return { text: '', isFailure: false }
		}

		return { text: `${controlLabel(pressedControl)} failed`, isFailure: true }
	})

	const status = $derived(newestAction === 'hold' ? holdStatus : jogStatus)

	// Why the joint rows are held back, other than a move in flight, which the row says by itself.
	const jogBlockedReason = $derived.by(() => {
		if (isManualMode) return MANUAL_MODE_TEXT
		if (hasReadFailed) return POSITION_UNREAD_REASON
		if (isLoadingLimits) return LOADING_LIMITS_TEXT
		return undefined
	})

	const setHomeReason = $derived.by(() => {
		if (jointDegrees === undefined) return NO_POSITIONS_REASON
		if (jointPositionsQuery.isError) return POSITION_UNREAD_REASON
		return undefined
	})

	$effect(() => () => {
		hold.release()
	})

	$effect(() => queue.dispose)

	// Stop raises it, from wherever on the page it renders.
	$effect(() =>
		holdCancel.subscribe(() => {
			hold.cancel()
			queue.cancel()
		})
	)

	$effect(() => {
		if (isManualMode) {
			untrack(() => {
				hold.cancel()
				queue.cancel()
			})
		}
	})

	function jointLabel(joint: number) {
		return `Joint ${joint}`
	}

	function formatDegrees(value: number) {
		return value.toFixed(READOUT_DECIMALS)
	}

	function controlLabel(control: HeldControl) {
		return control.kind === 'zero' ? ZERO_LABEL : HOME_LABEL
	}

	function movingText(control: HeldControl) {
		return `Moving to ${controlLabel(control)}`
	}

	// The hold words stay in the description beside a reason, so a held-back button still says how to hold it.
	function describedBy(reasonId: string | undefined) {
		return reasonId === undefined ? holdWordsId : `${holdWordsId} ${reasonId}`
	}

	function connectedMotionClient() {
		const client = motionClient.current
		if (client === undefined) {
			throw new Error('The motion service is not connected.')
		}

		return client
	}

	async function moveToJointGoal(
		goal: readonly number[],
		pose: JogPose,
		signal: AbortSignal | undefined
	) {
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

	// Rows not in `targets` keep their live angle.
	async function moveJointsTo(targets: ReadonlyMap<number, number>) {
		// A jog waits in its queue before it is sent, so a read can fail after the press.
		if (hasReadFailed) throw new Error(POSITION_UNREAD_REASON)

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

		if (outcome === undefined) throw new JogDroppedError('arm')
		if (outcome !== 'succeeded') {
			throw new Error('The arm did not move the joints.')
		}
	}

	function jointGoalDriver(goal: readonly number[], pose: JogPose): RunWhileHeldDriver {
		return {
			kind: 'run-while-held',
			run: (signal) => moveToJointGoal(goal, pose, signal),
		}
	}

	function rangeFor(joint: number): JogRange {
		return {
			start: jointDegrees?.[joint] ?? 0,
			min: jointLimits.at(joint)?.minDegrees ?? Number.NEGATIVE_INFINITY,
			max: jointLimits.at(joint)?.maxDegrees ?? Number.POSITIVE_INFINITY,
		}
	}

	function pressJoint(joint: number, direction: JogDirection) {
		if (jointDegrees === undefined || isJogBlocked) {
			return
		}

		const step = direction === 'decrease' ? -steps.jointDegrees : steps.jointDegrees
		newestAction = 'jog'
		queue.beginHold(joint, step, rangeFor(joint))
	}

	function seekJoint(joint: number, target: number) {
		if (jointDegrees === undefined || isJogBlocked) {
			return
		}

		newestAction = 'jog'
		queue.seek(joint, target, rangeFor(joint))
	}

	function pressGoal(control: HeldControl, goal: readonly number[] | undefined) {
		const pose = currentPose
		if (goal === undefined || pose === undefined || isMoveBlocked) {
			return
		}

		if (hold.press(jointGoalDriver(goal, pose))) {
			pressedControl = control
			newestAction = 'hold'
		}
	}

	function zeroGoal() {
		return jointDegrees?.map(() => 0)
	}

	// Only the control whose press the engine took may end the hold, so a refused press never releases another's.
	function releaseIf(isPressed: (control: HeldControl) => boolean) {
		if (pressedControl !== undefined && isPressed(pressedControl)) {
			hold.release()
		}
	}

	function goalReason(kind: HeldControl['kind']) {
		if (isManualMode) return MANUAL_MODE_TEXT
		// The control being held stays pressed, since its goal is fixed and letting go stops the arm.
		if (poseQuery.isError && heldControl?.kind !== kind) return POSITION_UNREAD_REASON
		if (kind === 'home' && armHome.jointDegrees === undefined) return NO_HOME_REASON
		if (currentPose === undefined) return NO_POSE_REASON
		if (motionGuard.isBusy && heldControl?.kind !== kind) return BUSY_REASON
		return undefined
	}

	function jogMoveFor(joint: number) {
		const entry = queue.entryFor(joint)
		return entry && jogMoveOf(entry)
	}

	function setCurrentAsHome() {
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
				class="button button-compact touch-none"
				type="button"
				{...heldBack}
				aria-describedby={describedBy(heldBack['aria-describedby'])}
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
	class="grow flex-col gap-2"
	{sectionErrors}
>
	<Section.Body isLoading={sectionErrors.isLoading}>
		{#if isBuiltin}
			<div class="flex w-full min-w-0 flex-col gap-2">
				<div class="flex min-w-0 flex-col gap-2">
					<div
						aria-label="Joints"
						class="field-grid min-w-0 gap-y-1"
						role="group"
					>
						{#each jointDegrees ?? [] as degrees, joint (joint)}
							<JogRow
								label={jointLabel(joint)}
								formatValue={formatDegrees}
								unit={DEGREES_UNIT}
								step={steps.jointDegrees}
								min={jointLimits.at(joint)?.minDegrees}
								max={jointLimits.at(joint)?.maxDegrees}
								value={degrees}
								isBusy={isGroupBusy}
								move={jogMoveFor(joint)}
								notice={queue.entryFor(joint)?.notice}
								blockedReason={jogBlockedReason}
								onpress={(direction) => {
									pressJoint(joint, direction)
								}}
								onrelease={queue.endHold}
								onseek={(target) => {
									seekJoint(joint, target)
								}}
								onseekend={() => {
									queue.endSeek(joint)
								}}
							/>
						{/each}
					</div>
					<div class="flex flex-wrap items-center gap-2">
						<span
							id={holdWordsId}
							class="text-subtle-2 text-xs"
						>
							Hold to move to
						</span>
						{@render goalButton('zero', ZERO_LABEL, zeroGoal)}
						{@render goalButton('home', HOME_LABEL, () => armHome.jointDegrees)}
					</div>
					<div class="flex">
						<HeldBack reason={setHomeReason}>
							{#snippet children(heldBack)}
								<button
									class="button button-compact"
									type="button"
									{...heldBack}
									onclick={() => {
										if (setHomeReason === undefined) setCurrentAsHome()
									}}
								>
									Set current as home
								</button>
							{/snippet}
						</HeldBack>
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
				<StatusLine
					text={status.text}
					isFailure={status.isFailure}
				/>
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
