<script lang="ts">
	import type { JogDirection } from '#lib/components/jog-move.js'

	import { Folder, ToggleButtons } from '@viamrobotics/prime-controls'
	import { ArmClient, MotionClient, type RobotClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceQuery,
		createRobotQuery,
		useResourceStatuses,
		useRobotClient,
	} from '@viamrobotics/svelte-sdk'
	import AxisReadout from '#lib/components/AxisReadout.svelte'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import JogRow from '#lib/components/JogRow.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { type JogRange, useJogQueue } from '#lib/components/useJogQueue.svelte.js'
	import { toError } from '#lib/to-error.js'
	import { untrack } from 'svelte'
	import { SvelteMap } from 'svelte/reactivity'

	import { useArmState } from './arm-state.svelte'
	import ArmStepsFolder from './ArmStepsFolder.svelte'
	import {
		composeJogGoal,
		type JogAxis,
		type JogFrame,
		type JogMotion,
		type JogPose,
	} from './jog-pose-goal'
	import { poseGoalMoveArgs } from './motion-jog-request'
	import { canPlanMotion, moveMotionServiceName } from './move-control-mode'
	import { orientationVectorToRollPitchYaw, type RollPitchYawDegrees } from './orientation-vector'
	import { useArmMotionTracking } from './use-arm-motion-tracking.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	type JogKind = JogMotion['kind']

	interface JogRowSpec {
		label: string
		axis: JogAxis
	}

	/** What a row's entry started from. The move composes its total onto this pose, in this frame. */
	interface JogStart {
		kind: JogKind
		axis: JogAxis
		label: string
		pose: JogPose
		frame: JogFrame
		isStraightLine: boolean
	}

	const FRAME_SYSTEM_REFETCH_INTERVAL_MS = 5000
	const MANUAL_MODE_REFETCH_INTERVAL_MS = 1000
	const READOUT_DECIMALS = 2
	const MILLIMETERS = 'mm'
	const DEGREES = '°'
	const POSITION_ROWS: JogRowSpec[] = [
		{ label: 'X', axis: 'x' },
		{ label: 'Y', axis: 'y' },
		{ label: 'Z', axis: 'z' },
	]
	const ORIENTATION_ROWS: JogRowSpec[] = [
		{ label: 'Roll', axis: 'x' },
		{ label: 'Pitch', axis: 'y' },
		{ label: 'Yaw', axis: 'z' },
	]
	const ANGLE_ABOUT_AXIS: Record<JogAxis, keyof RollPitchYawDegrees> = {
		x: 'roll',
		y: 'pitch',
		z: 'yaw',
	}
	const FRAME_ITEMS = [
		{ value: 'world', label: 'World' },
		{ value: 'end-effector', label: 'End effector' },
	] satisfies { value: JogFrame; label: string }[]
	const FRAME_NAMES: Record<JogFrame, string> = { world: 'World', 'end-effector': 'End effector' }
	const DIRECTION_SIGN: Record<JogDirection, number> = { decrease: -1, increase: 1 }
	// The queue sums a row's travel from zero. The move composes that total onto the start pose.
	const UNBOUNDED_TRAVEL: JogRange = {
		start: 0,
		min: Number.NEGATIVE_INFINITY,
		max: Number.POSITIVE_INFINITY,
	}
	// The end effector's position in its own frame is always zero.
	const END_EFFECTOR_ORIGIN = 0
	const NO_MOTION_TEXT = 'Jogging needs a motion service that can move this arm.'
	const MANUAL_MODE_TEXT = 'Exit manual mode to move'

	const instanceId = $props.id()
	const manualModeHintId = `${instanceId}-manual-mode`
	const worldReadoutLabelId = `${instanceId}-world-readout`

	const motionServices = useResourceStatuses(() => partID, 'motion')
	const motionServiceNames = $derived(
		motionServices.current
			.map((service) => service.name?.name)
			.filter((name): name is string => name !== undefined)
	)
	const motionServiceName = $derived(moveMotionServiceName(motionServiceNames))

	const robotClient = useRobotClient(() => partID)
	const frameSystemQuery = createRobotQuery(robotClient, 'frameSystemConfig', () => ({
		refetchInterval: FRAME_SYSTEM_REFETCH_INTERVAL_MS,
	}))
	const frameSystem = $derived(frameSystemQuery.data)
	const canMove = $derived(
		frameSystem !== undefined && canPlanMotion(motionServiceNames, frameSystem, resourceName)
	)
	const cannotMove = $derived(
		motionServiceName === undefined || (frameSystem !== undefined && !canMove)
	)

	const motionClient = createResourceClient(
		MotionClient,
		() => partID,
		() => motionServiceName ?? ''
	)
	const armClient = createResourceClient(
		ArmClient,
		() => partID,
		() => resourceName
	)

	const propertiesQuery = createResourceQuery(armClient, 'getProperties')
	const supportsManualMode = $derived(propertiesQuery.data?.supportManualMode === true)
	const manualModeQuery = createResourceQuery(armClient, 'getManualMode', () => ({
		refetchInterval: MANUAL_MODE_REFETCH_INTERVAL_MS,
		enabled: supportsManualMode,
	}))
	const isManualMode = $derived(supportsManualMode && manualModeQuery.data === true)

	const {
		motion: motionGuard,
		jogSteps: steps,
		holdCancel,
	} = untrack(() => useArmState(partID, resourceName))

	const motionTracking = useArmMotionTracking(armClient, {
		isMovePending: () => motionGuard.isBusy,
		refetchPosition: () => poseQuery.refetch(),
	})
	const refetchInterval = $derived(motionTracking.refetchInterval)

	const poseQuery = createRobotQuery(
		robotClient,
		'getPose',
		() => [resourceName, 'world', []] satisfies Parameters<RobotClient['getPose']>,
		() => ({ refetchInterval, enabled: canMove })
	)

	const livePose: JogPose | undefined = $derived.by(() => {
		const pose = poseQuery.data?.pose
		if (pose === undefined) {
			return undefined
		}
		const { x, y, z, oX, oY, oZ, theta } = pose
		return { x, y, z, oX, oY, oZ, theta }
	})
	const rollPitchYaw = $derived(
		livePose === undefined ? undefined : orientationVectorToRollPitchYaw(livePose)
	)

	let jogFailure = $state<Error | undefined>()

	const sectionErrors = useSectionErrors(() => ({
		queries: [frameSystemQuery, poseQuery, propertiesQuery, manualModeQuery],
		mutations: [{ error: jogFailure ?? null }],
	}))

	let frame = $state<JogFrame>('world')

	const getFrame = () => frame
	const setFrame = (next: string) => {
		frame = next === 'end-effector' ? 'end-effector' : 'world'
	}

	const stepUnit = (kind: JogKind) => (kind === 'translate' ? MILLIMETERS : DEGREES)
	const stepSizeFor = (kind: JogKind) =>
		kind === 'translate' ? steps.positionMillimeters : steps.orientationDegrees
	const formatReadout = (value: number) => value.toFixed(READOUT_DECIMALS)

	const rowKey = (kind: JogKind, axis: JogAxis) => `${kind}-${axis}`

	// Keyed by `rowKey`. Written when a press starts a new entry, read when that entry is sent.
	const starts = new SvelteMap<string, JogStart>()

	const motionOf = (start: JogStart, amount: number): JogMotion =>
		start.kind === 'translate'
			? { kind: 'translate', axis: start.axis, millimeters: amount }
			: { kind: 'rotate', axis: start.axis, degrees: amount }

	const goalOf = (start: JogStart, amount: number) =>
		composeJogGoal(start.pose, motionOf(start, amount), start.frame)

	// A goal, read the way its row reads the live pose. An end-effector row counts travel, which is the amount itself.
	const rowTarget = (start: JogStart, amount: number) => {
		if (start.kind === 'rotate') {
			return orientationVectorToRollPitchYaw(goalOf(start, amount))[ANGLE_ABOUT_AXIS[start.axis]]
		}
		if (start.frame === 'end-effector') {
			return amount
		}
		return goalOf(start, amount)[start.axis]
	}

	const connectedMotionClient = () => {
		const client = motionClient.current
		if (client === undefined) {
			throw new Error('The motion service is not connected.')
		}
		return client
	}

	// A press dropped while the group is busy moved nothing, so it fails.
	const moveRow = async (key: string) => {
		const start = starts.get(key)
		const entry = queue.entryFor(key)
		if (start === undefined || entry === undefined) {
			throw new Error('The jog has no start pose.')
		}
		const [destination, componentName, worldState, constraints, extra] = poseGoalMoveArgs({
			armName: resourceName,
			goal: goalOf(start, entry.delta),
			isStraightLine: start.isStraightLine,
		})
		jogFailure = undefined
		const outcome = await motionGuard.run(async () => {
			try {
				const motion = connectedMotionClient()
				await motion.move(
					destination,
					componentName,
					worldState,
					constraints,
					extra,
					motion.callOptions
				)
			} catch (error) {
				jogFailure = toError(error)
				throw error
			}
		})
		if (outcome !== 'succeeded') {
			throw new Error('The arm did not move.')
		}
	}

	// Clicks and holds on a row add up to one move, sent once the row goes quiet.
	const queue = useJogQueue<string>({
		send: (_targets, key) => moveRow(key),
	})

	const pressRow = (kind: JogKind, row: JogRowSpec, direction: JogDirection) => {
		const pose = livePose
		const key = rowKey(kind, row.axis)
		const status = queue.entryFor(key)?.status
		if (pose === undefined || isManualMode || status === 'sending') {
			return
		}
		if (status !== 'queuing') {
			starts.set(key, {
				kind,
				axis: row.axis,
				label: row.label,
				pose,
				frame,
				isStraightLine: steps.isStraightLine,
			})
		}
		queue.beginHold(key, DIRECTION_SIGN[direction] * stepSizeFor(kind), UNBOUNDED_TRAVEL)
	}

	const jogMoveFor = (kind: JogKind, row: JogRowSpec) => {
		const entry = queue.entryFor(rowKey(kind, row.axis))
		const start = starts.get(rowKey(kind, row.axis))
		if (entry === undefined || start === undefined) {
			return undefined
		}
		return { target: rowTarget(start, entry.delta), status: entry.status }
	}

	const formatTarget = (start: JogStart, amount: number) => {
		const separator = start.kind === 'translate' ? ' ' : ''
		return `${formatReadout(rowTarget(start, amount))}${separator}${stepUnit(start.kind)}`
	}

	const statusText = $derived.by(() => {
		const rowEntries = [...starts.keys()]
			.map((key) => queue.entryFor(key))
			.filter((entry) => entry !== undefined)
		const sending = rowEntries.find((entry) => entry.status === 'sending')
		const sendingStart = sending && starts.get(sending.key)
		if (sending !== undefined && sendingStart !== undefined) {
			return `Moving ${sendingStart.label} to ${formatTarget(sendingStart, sending.delta)}`
		}
		return rowEntries.some((entry) => entry.status === 'failed') ? 'Move failed' : ''
	})

	const isStepperBlocked = $derived(motionGuard.isBusy || isManualMode)

	const positionValue = (axis: JogAxis): number | undefined => {
		if (livePose === undefined) {
			return undefined
		}
		return frame === 'world' ? livePose[axis] : END_EFFECTOR_ORIGIN
	}

	const orientationValue = (axis: JogAxis) => rollPitchYaw?.[ANGLE_ABOUT_AXIS[axis]]

	const worldReadout = (axis: JogAxis) => {
		const value = livePose?.[axis]
		return value === undefined ? undefined : formatReadout(value)
	}

	const jogBlockedReason = $derived(isManualMode ? MANUAL_MODE_TEXT : undefined)

	$effect(() => {
		if (isManualMode) {
			untrack(() => {
				queue.cancel()
			})
		}
	})

	$effect(() => queue.dispose)

	// Stop raises it, from wherever on the page it renders.
	$effect(() => holdCancel.subscribe(queue.cancel))
</script>

{#snippet jogRows(
	kind: JogKind,
	rows: JogRowSpec[],
	value: (row: JogRowSpec) => number | undefined
)}
	{#each rows as row (row.axis)}
		<JogRow
			label={row.label}
			value={value(row)}
			formatValue={formatReadout}
			unit={stepUnit(kind)}
			step={stepSizeFor(kind)}
			min={undefined}
			max={undefined}
			isBusy={isStepperBlocked}
			move={jogMoveFor(kind, row)}
			blockedReason={jogBlockedReason}
			onPress={(direction) => {
				pressRow(kind, row, direction)
			}}
			onRelease={queue.endHold}
		/>
	{/each}
{/snippet}

<div class="@container flex min-w-0 grow flex-col">
	<ControlSection
		title="Jog"
		{sectionErrors}
		class="grow flex-col gap-2"
	>
		<Section.Body isLoading={sectionErrors.isLoading}>
			{#if canMove}
				<div class="flex w-full min-w-0 flex-col gap-2">
					<ToggleButtons
						label="Frame"
						items={FRAME_ITEMS}
						bind:value={getFrame, setFrame}
					/>
					<div
						role="group"
						aria-label="{FRAME_NAMES[frame]} position"
						class="field-grid min-w-0 gap-y-1"
					>
						{@render jogRows('translate', POSITION_ROWS, (row) => positionValue(row.axis))}
					</div>
					{#if frame === 'end-effector'}
						<div
							role="group"
							aria-labelledby={worldReadoutLabelId}
							class="flex flex-col gap-1"
						>
							<span
								id={worldReadoutLabelId}
								class="control-label"
							>
								Position in world
							</span>
							<!-- One box a line until three fit side by side with "-1234.56 mm" in each, so no value is cut short. -->
							<div class="@container min-w-0">
								<div class="grid grid-cols-1 gap-x-2 gap-y-1 @min-[21rem]:grid-cols-3">
									{#each POSITION_ROWS as row (row.axis)}
										<AxisReadout
											label={row.label}
											value={worldReadout(row.axis)}
											suffix={MILLIMETERS}
										/>
									{/each}
								</div>
							</div>
						</div>
					{/if}
					{#if isManualMode}
						<p
							id={manualModeHintId}
							class="text-subtle-1 text-xs"
						>
							{MANUAL_MODE_TEXT}
						</p>
					{/if}
					<StatusLine text={statusText} />
					<Folder
						title="Orientation"
						open={false}
					>
						<div
							role="group"
							aria-label="{FRAME_NAMES[frame]} orientation"
							class="field-grid min-w-0 gap-y-1"
						>
							{@render jogRows('rotate', ORIENTATION_ROWS, (row) => orientationValue(row.axis))}
						</div>
					</Folder>
				</div>
			{:else if cannotMove}
				<p class="text-subtle-1 text-xs">{NO_MOTION_TEXT}</p>
			{/if}
		</Section.Body>
		{#if canMove}
			<ArmStepsFolder
				{steps}
				fields={['position', 'orientation', 'straight-line']}
			/>
		{/if}
	</ControlSection>
</div>
