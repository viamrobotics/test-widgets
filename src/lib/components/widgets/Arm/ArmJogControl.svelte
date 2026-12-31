<!--
@component
Moves the end effector in small steps along or about one axis, in the world frame or the end effector's frame. It sends each move through the motion service's `move` and reads the pose with `getPose`, so it needs a motion service that can plan for the arm, and an arm that is in the frame system. Presses on a row add up and send as one move once the row goes quiet. It is in the motion group, so while one move is in flight the other members are disabled and a press is dropped, never queued. It reads the step sizes it shares with `Arm.Joints`, and it ends any hold when `Arm.Stop` is pressed. It is held back while the arm is in manual mode, which it reads with `getManualMode` when the arm reports manual mode in `getProperties`.
-->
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
	import { JogDroppedError } from '#lib/components/jog-dropped-error.js'
	import JogRow from '#lib/components/JogRow.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { jogMoveOf, useJogQueue } from '#lib/components/useJogQueue.svelte.js'
	import { toError } from '#lib/to-error.js'
	import { untrack } from 'svelte'
	import { SvelteMap } from 'svelte/reactivity'

	import {
		ANGLE_ABOUT_AXIS,
		DEGREES,
		DIRECTION_SIGN,
		END_EFFECTOR_ORIGIN,
		FRAME_ITEMS,
		FRAME_NAMES,
		type JogKind,
		type JogRowSpec,
		type JogStart,
		MILLIMETERS,
		NO_MOTION_TEXT,
		ORIENTATION_ROWS,
		POSITION_ROWS,
		UNBOUNDED_TRAVEL,
	} from './arm-jog-control'
	import { READOUT_DECIMALS } from './arm-readout-decimals'
	import { MANUAL_MODE_REFETCH_INTERVAL_MS } from './arm-refetch-intervals'
	import { useArmState } from './arm-state'
	import { MANUAL_MODE_TEXT, POSITION_UNREAD_REASON } from './arm-widget-reasons'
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
	import { orientationVectorToRollPitchYaw } from './orientation-vector'
	import { useArmMotionTracking } from './useArmMotionTracking.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const instanceId = $props.id()
	const manualModeHintId = `${instanceId}-manual-mode`
	const worldReadoutLabelId = `${instanceId}-world-readout`

	// Keyed by `rowKey`. Written when a press starts a new entry, read when that entry is sent.
	const starts = new SvelteMap<string, JogStart>()

	const {
		motion: motionGuard,
		jogSteps: steps,
		holdCancel,
	} = untrack(() => useArmState(partID, resourceName))

	const motionServices = useResourceStatuses(() => partID, 'motion')
	const robotClient = useRobotClient(() => partID)
	// Read once. The machine watcher refetches it when the config changes, and a timer per widget
	// would fetch a large frame system once for each widget on the page.
	const frameSystemQuery = createRobotQuery(robotClient, 'frameSystemConfig', {
		refetchInterval: false,
		staleTime: Infinity,
	})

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

	let jogFailure = $state<Error | undefined>()
	let frame = $state<JogFrame>('world')

	const motionServiceNames = $derived(
		motionServices.current
			.map((service) => service.name?.name)
			.filter((name): name is string => name !== undefined)
	)

	const motionServiceName = $derived(moveMotionServiceName(motionServiceNames))
	const frameSystem = $derived(frameSystemQuery.data)
	const canMove = $derived(
		frameSystem !== undefined && canPlanMotion(motionServiceNames, frameSystem, resourceName)
	)

	const cannotMove = $derived(
		motionServiceName === undefined || (frameSystem !== undefined && !canMove)
	)

	const supportsManualMode = $derived(propertiesQuery.data?.supportManualMode === true)

	const manualModeQuery = createResourceQuery(armClient, 'getManualMode', () => ({
		refetchInterval: MANUAL_MODE_REFETCH_INTERVAL_MS,
		enabled: supportsManualMode,
	}))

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

	const sectionErrors = useSectionErrors(() => ({
		queries: [frameSystemQuery, poseQuery, propertiesQuery, manualModeQuery],
		mutations: [{ error: jogFailure ?? null }],
	}))

	// Clicks and holds on a row add up to one move, sent once the row goes quiet.
	const queue = useJogQueue<string>({
		send: (_targets, key) => moveRow(key),
	})

	const isManualMode = $derived(supportsManualMode && manualModeQuery.data === true)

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

	const status = $derived.by(() => {
		const rowEntries = [...starts.keys()]
			.map((key) => queue.entryFor(key))
			.filter((entry) => entry !== undefined)

		const sending = rowEntries.find((entry) => entry.status === 'sending')
		const sendingStart = sending && starts.get(sending.key)
		if (sending !== undefined && sendingStart !== undefined) {
			const text = `Moving ${sendingStart.label} to ${formatTarget(sendingStart, sending.delta)}`
			return { text, isFailure: false }
		}

		const hasFailed = rowEntries.some((entry) => entry.status === 'failed')
		return { text: hasFailed ? 'Move failed' : '', isFailure: hasFailed }
	})

	const isStepperBlocked = $derived(motionGuard.isBusy || isManualMode || poseQuery.isError)

	const jogBlockedReason = $derived.by(() => {
		if (isManualMode) return MANUAL_MODE_TEXT
		if (poseQuery.isError) return POSITION_UNREAD_REASON
		return undefined
	})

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

	function setFrame(next: string) {
		frame = next === 'end-effector' ? 'end-effector' : 'world'
	}

	function stepUnit(kind: JogKind) {
		return kind === 'translate' ? MILLIMETERS : DEGREES
	}

	function stepSizeFor(kind: JogKind) {
		return kind === 'translate' ? steps.positionMillimeters : steps.orientationDegrees
	}

	function formatReadout(value: number) {
		return value.toFixed(READOUT_DECIMALS)
	}

	function rowKey(kind: JogKind, axis: JogAxis) {
		return `${kind}-${axis}`
	}

	function motionOf(start: JogStart, amount: number): JogMotion {
		return start.kind === 'translate'
			? { kind: 'translate', axis: start.axis, millimeters: amount }
			: { kind: 'rotate', axis: start.axis, degrees: amount }
	}

	function goalOf(start: JogStart, amount: number) {
		return composeJogGoal(start.pose, motionOf(start, amount), start.frame)
	}

	// A goal, read the way its row reads the live pose. An end-effector row counts travel, which is the amount itself.
	function rowTarget(start: JogStart, amount: number) {
		if (start.kind === 'rotate') {
			return orientationVectorToRollPitchYaw(goalOf(start, amount))[ANGLE_ABOUT_AXIS[start.axis]]
		}

		if (start.frame === 'end-effector') {
			return amount
		}

		return goalOf(start, amount)[start.axis]
	}

	function connectedMotionClient() {
		const client = motionClient.current
		if (client === undefined) {
			throw new Error('The motion service is not connected.')
		}

		return client
	}

	async function moveRow(key: string) {
		// A jog waits in its queue before it is sent, so the read can fail after the press.
		if (poseQuery.isError) throw new Error(POSITION_UNREAD_REASON)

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

		if (outcome === undefined) throw new JogDroppedError('arm')
		if (outcome !== 'succeeded') {
			throw new Error('The arm did not move.')
		}
	}

	function pressRow(kind: JogKind, row: JogRowSpec, direction: JogDirection) {
		const pose = livePose
		const key = rowKey(kind, row.axis)
		const status = queue.entryFor(key)?.status
		if (pose === undefined || jogBlockedReason !== undefined || status === 'sending') {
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

	function jogMoveFor(kind: JogKind, row: JogRowSpec) {
		const entry = queue.entryFor(rowKey(kind, row.axis))
		const start = starts.get(rowKey(kind, row.axis))
		if (entry === undefined || start === undefined) {
			return undefined
		}

		return jogMoveOf(entry, rowTarget(start, entry.delta))
	}

	function formatTarget(start: JogStart, amount: number) {
		const separator = start.kind === 'translate' ? ' ' : ''
		return `${formatReadout(rowTarget(start, amount))}${separator}${stepUnit(start.kind)}`
	}

	function positionValue(axis: JogAxis): number | undefined {
		if (livePose === undefined) {
			return undefined
		}

		return frame === 'world' ? livePose[axis] : END_EFFECTOR_ORIGIN
	}

	function orientationValue(axis: JogAxis) {
		return rollPitchYaw?.[ANGLE_ABOUT_AXIS[axis]]
	}

	function worldReadout(axis: JogAxis) {
		const value = livePose?.[axis]
		return value === undefined ? undefined : formatReadout(value)
	}
</script>

{#snippet jogRows(
	kind: JogKind,
	rows: JogRowSpec[],
	value: (row: JogRowSpec) => number | undefined
)}
	{#each rows as row (row.axis)}
		<JogRow
			label={row.label}
			formatValue={formatReadout}
			unit={stepUnit(kind)}
			step={stepSizeFor(kind)}
			min={undefined}
			max={undefined}
			value={value(row)}
			isBusy={isStepperBlocked}
			move={jogMoveFor(kind, row)}
			notice={queue.entryFor(rowKey(kind, row.axis))?.notice}
			blockedReason={jogBlockedReason}
			onpress={(direction) => {
				pressRow(kind, row, direction)
			}}
			onrelease={queue.endHold}
		/>
	{/each}
{/snippet}

<div class="@container flex min-w-0 grow flex-col">
	<ControlSection
		title="Jog"
		class="grow flex-col gap-2"
		{sectionErrors}
	>
		<Section.Body isLoading={sectionErrors.isLoading}>
			{#if canMove}
				<div class="flex w-full min-w-0 flex-col gap-2">
					<ToggleButtons
						bind:value={() => frame, setFrame}
						label="Frame"
						items={FRAME_ITEMS}
					/>
					<div
						aria-label="{FRAME_NAMES[frame]} position"
						class="field-grid min-w-0 gap-y-1"
						role="group"
					>
						{@render jogRows('translate', POSITION_ROWS, (row) => positionValue(row.axis))}
					</div>
					{#if frame === 'end-effector'}
						<div
							aria-labelledby={worldReadoutLabelId}
							class="flex flex-col gap-1"
							role="group"
						>
							<span
								id={worldReadoutLabelId}
								class="control-label"
							>
								Position in world (mm)
							</span>
							<div class="grid grid-cols-3 gap-1">
								{#each POSITION_ROWS as row (row.axis)}
									<AxisReadout
										label={row.label}
										value={worldReadout(row.axis)}
									/>
								{/each}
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
					<StatusLine
						text={status.text}
						isFailure={status.isFailure}
					/>
					<Folder
						title="Orientation"
						open={false}
					>
						<div
							aria-label="{FRAME_NAMES[frame]} orientation"
							class="field-grid min-w-0 gap-y-1"
							role="group"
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
