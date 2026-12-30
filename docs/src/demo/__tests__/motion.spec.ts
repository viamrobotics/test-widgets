import { Code, ConnectError } from '@connectrpc/connect'
import { ArmClient, MotionClient } from '@viamrobotics/sdk'
import { MathUtils } from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
	jointGoalMoveArgs,
	poseGoalMoveArgs,
} from '../../../../src/lib/components/widgets/Arm/motion-jog-request'
import { orientationVectorToQuaternion } from '../../../../src/lib/components/widgets/Arm/orientation-vector'
import { WORLD_FRAME } from '../../../../src/lib/components/widgets/Motion/frame-system-config'
import { forwardKinematics } from '../arm/arm-kinematics'
import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'
import { type DemoPose, IDENTITY_POSE } from '../demo-pose'

const ARM_NAME = demoResourceName('arm')
const MOTION_NAME = 'builtin'

const ONE_TICK_MS = 50
const HALF_SECOND_MS = 500
const FAR_FUTURE_MS = 60_000
const POSITION_DIGITS = 1
const ANGLE_DIGITS = 1
const JOINT_DIGITS = 6

const TARGET_JOINT_DEGREES = [45, 10, -70, 0, 60, 30]
const SHOULDER_JOINT = 1
const WAIST_JOINT = 0
const WAIST_TARGET_DEGREES = 60
/** This limit converts to radians and back as 116.00000000000001. */
const SHOULDER_LIMIT_DEGREES = 116

const TOOL_TRAVEL_MM = 50
const LINE_TRAVEL_MM = 150
/** The waypoints are 5 mm apart, so a straight move bows far less than this. */
const LINE_TOLERANCE_MM = 0.05
const OUT_OF_REACH_MM = 2000

describe('demo motion service move', () => {
	let machine: DemoMachine
	let arm: ArmClient
	let motion: MotionClient

	beforeEach(() => {
		vi.useFakeTimers()
		machine = createDemoMachine()
		arm = new ArmClient(machine.client, ARM_NAME)
		motion = new MotionClient(machine.client, MOTION_NAME)
	})

	afterEach(() => {
		machine.dispose()
		vi.useRealTimers()
	})

	async function readPose(): Promise<DemoPose> {
		const { pose } = await machine.client.getPose(ARM_NAME, WORLD_FRAME)
		if (pose === undefined) {
			throw new Error('the arm has no pose')
		}
		return pose
	}

	async function readJoints(): Promise<number[]> {
		const { values } = await arm.getJointPositions()
		return values
	}

	async function withJoint(joint: number, degrees: number): Promise<number[]> {
		return (await readJoints()).with(joint, degrees)
	}

	function moveInWorld(goal: DemoPose, isStraightLine = false): Promise<boolean> {
		return motion.move(...poseGoalMoveArgs({ armName: ARM_NAME, goal, isStraightLine }))
	}

	async function moveJoints(jointDegrees: number[]): Promise<boolean> {
		const currentPose = await readPose()
		return motion.move(...jointGoalMoveArgs({ armName: ARM_NAME, currentPose, jointDegrees }))
	}

	async function arrive(move: Promise<boolean>): Promise<boolean> {
		await vi.advanceTimersByTimeAsync(FAR_FUTURE_MS)
		return move
	}

	function expectSamePose(actual: DemoPose, expected: DemoPose): void {
		expect(actual.x).toBeCloseTo(expected.x, POSITION_DIGITS)
		expect(actual.y).toBeCloseTo(expected.y, POSITION_DIGITS)
		expect(actual.z).toBeCloseTo(expected.z, POSITION_DIGITS)
		const turnRadians = orientationVectorToQuaternion(actual).angleTo(
			orientationVectorToQuaternion(expected)
		)
		expect(MathUtils.radToDeg(turnRadians)).toBeCloseTo(0, ANGLE_DIGITS)
	}

	function expectSameJoints(actual: number[], expected: number[]): void {
		expect(actual).toHaveLength(expected.length)
		for (const [index, degrees] of expected.entries()) {
			expect(actual[index]).toBeCloseTo(degrees, JOINT_DIGITS)
		}
	}

	async function expectRefusal(move: () => Promise<boolean>, code: Code): Promise<void> {
		const startJointDegrees = await readJoints()

		const error = ConnectError.from(await move().catch((reason: unknown) => reason))

		expect(error.code).toBe(code)
		await vi.advanceTimersByTimeAsync(HALF_SECOND_MS)
		await expect(readJoints()).resolves.toEqual(startJointDegrees)
	}

	/** The farthest the end effector gets from the line along y while the move runs. */
	async function measureBow(move: Promise<boolean>, start: DemoPose): Promise<number> {
		let bowMm = 0
		for (let elapsedMs = 0; elapsedMs < FAR_FUTURE_MS; elapsedMs += ONE_TICK_MS) {
			await vi.advanceTimersByTimeAsync(ONE_TICK_MS)
			const { x, z } = await readPose()
			bowMm = Math.max(bowMm, Math.hypot(x - start.x, z - start.z))
		}
		await move
		return bowMm
	}

	it('moves the arm to a pose in the world', async () => {
		const goal = forwardKinematics(TARGET_JOINT_DEGREES)

		await expect(arrive(moveInWorld(goal))).resolves.toBe(true)

		expectSamePose(await readPose(), goal)
	})

	it('turns only the joints a joint goal changes, whatever its destination', async () => {
		const goal = await withJoint(WAIST_JOINT, WAIST_TARGET_DEGREES)
		const [, ...rest] = jointGoalMoveArgs({
			armName: ARM_NAME,
			currentPose: await readPose(),
			jointDegrees: goal,
		})
		const otherPose = forwardKinematics(TARGET_JOINT_DEGREES)

		const move = motion.move({ referenceFrame: WORLD_FRAME, pose: otherPose }, ...rest)

		await expect(arrive(move)).resolves.toBe(true)
		expectSameJoints(await readJoints(), goal)
	})

	it('accepts a joint goal at a limit that rounds past it in radians', async () => {
		const goal = await withJoint(SHOULDER_JOINT, SHOULDER_LIMIT_DEGREES)

		await expect(arrive(moveJoints(goal))).resolves.toBe(true)

		expect((await readJoints())[SHOULDER_JOINT]).toBe(SHOULDER_LIMIT_DEGREES)
	})

	it('rejects a joint goal one degree past a limit', async () => {
		const goal = await withJoint(SHOULDER_JOINT, SHOULDER_LIMIT_DEGREES + 1)

		await expectRefusal(() => moveJoints(goal), Code.InvalidArgument)
	})

	it('reads a pose in the frame of the arm from its end effector', async () => {
		const start = await readPose()
		const pose = { ...IDENTITY_POSE, z: TOOL_TRAVEL_MM }

		const move = motion.move({ referenceFrame: ARM_NAME, pose }, ARM_NAME)

		await expect(arrive(move)).resolves.toBe(true)
		// The orientation vector is the direction the tool points, which is the frame's own z axis.
		expectSamePose(await readPose(), {
			...start,
			x: start.x + TOOL_TRAVEL_MM * start.oX,
			y: start.y + TOOL_TRAVEL_MM * start.oY,
			z: start.z + TOOL_TRAVEL_MM * start.oZ,
		})
	})

	it('keeps to the line only with a linear constraint', async () => {
		const start = await readPose()
		const goal = { ...start, y: start.y - LINE_TRAVEL_MM }

		const straightBowMm = await measureBow(moveInWorld(goal, true), start)
		expectSamePose(await readPose(), goal)
		const freeBowMm = await measureBow(moveInWorld(start), start)

		expect(straightBowMm).toBeLessThan(LINE_TOLERANCE_MM)
		expect(freeBowMm).toBeGreaterThan(LINE_TOLERANCE_MM)
	})

	it('rejects a component other than the arm', async () => {
		const destination = {
			referenceFrame: WORLD_FRAME,
			pose: forwardKinematics(TARGET_JOINT_DEGREES),
		}

		await expectRefusal(
			() => motion.move(destination, demoResourceName('gantry')),
			Code.InvalidArgument
		)
	})

	it('rejects a destination in an unknown frame', async () => {
		const destination = { referenceFrame: 'nowhere', pose: forwardKinematics(TARGET_JOINT_DEGREES) }

		await expectRefusal(() => motion.move(destination, ARM_NAME), Code.NotFound)
	})

	it('rejects a pose out of reach', async () => {
		const goal = { ...(await readPose()), x: OUT_OF_REACH_MM }

		await expectRefusal(() => moveInWorld(goal), Code.OutOfRange)
	})

	it('refuses to move in manual mode', async () => {
		await arm.setManualMode(true, 0)

		await expectRefusal(
			() => moveInWorld(forwardKinematics(TARGET_JOINT_DEGREES)),
			Code.FailedPrecondition
		)
	})

	it('answers false when Stop ends the move early', async () => {
		const move = moveInWorld(forwardKinematics(TARGET_JOINT_DEGREES))
		await vi.advanceTimersByTimeAsync(HALF_SECOND_MS)

		await arm.stop()

		await expect(move).resolves.toBe(false)
	})

	it('stops the arm when the caller aborts', async () => {
		const controller = new AbortController()
		const [destination] = poseGoalMoveArgs({
			armName: ARM_NAME,
			goal: forwardKinematics(TARGET_JOINT_DEGREES),
			isStraightLine: false,
		})
		const move = motion.move(destination, ARM_NAME, undefined, undefined, undefined, {
			signal: controller.signal,
		})
		const outcome = expect(move).rejects.toThrow()
		await vi.advanceTimersByTimeAsync(HALF_SECOND_MS)
		await expect(arm.isMoving()).resolves.toBe(true)

		controller.abort()

		await outcome
		await expect(arm.isMoving()).resolves.toBe(false)
	})
})
