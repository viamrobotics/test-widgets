import { Code, ConnectError } from '@connectrpc/connect'
import { ArmClient } from '@viamrobotics/sdk'
import { MathUtils } from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
	collectJointPositionLimits,
	kinematicsOf,
} from '../../../../src/lib/components/widgets/Arm/joint-position-limits'
import { composeJogGoal } from '../../../../src/lib/components/widgets/Arm/jog-pose-goal'
import { orientationVectorToQuaternion } from '../../../../src/lib/components/widgets/Arm/orientation-vector'
import { WORLD_FRAME } from '../../../../src/lib/components/widgets/Motion/frame-system-config'
import { forwardKinematics, solveInverseKinematics } from '../arm/arm-kinematics'
import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'
import type { DemoPose } from '../demo-pose'

const ONE_TICK_MS = 50
const HALF_SECOND_MS = 500
const FAR_FUTURE_MS = 60_000
const POSITION_DIGITS = 1
const ANGLE_DIGITS = 1
const SAME_POSE_DIGITS = 6
const MILLISECONDS_PER_SECOND = 1000

const TARGET_JOINT_DEGREES = [45, 10, -70, 0, 60, 30]
/** The end pose of these joints is behind the arm, where a search from the start joints gets stuck. */
const BEHIND_THE_ARM_JOINT_DEGREES = [180, 0, -90, 0, 30, 0]
const SHOULDER_PAST_LIMIT_DEGREES = [0, 117, -60, 0, 60, 0]
const AXES = ['x', 'y', 'z'] as const
const JOG_MILLIMETERS = 10
const JOG_DEGREES = 5
const CARTESIAN_TRAVEL_MM = 100
const TICKS_TO_PARTWAY = 3
const OUT_OF_REACH_MM = 2000
const MANUAL_MODE_SECONDS = 90
const NO_TIME_LIMIT_SECONDS = 0

describe('demo arm', () => {
	let machine: DemoMachine
	let arm: ArmClient

	beforeEach(() => {
		vi.useFakeTimers()
		machine = createDemoMachine()
		arm = new ArmClient(machine.client, demoResourceName('arm'))
	})

	afterEach(() => {
		machine.dispose()
		vi.useRealTimers()
	})

	async function readPose(): Promise<DemoPose> {
		const { x, y, z, oX, oY, oZ, theta } = await arm.getEndPosition()
		return { x, y, z, oX, oY, oZ, theta }
	}

	async function readJoints(): Promise<number[]> {
		const { values } = await arm.getJointPositions()
		return values
	}

	async function arrive(move: Promise<void>): Promise<void> {
		await vi.advanceTimersByTimeAsync(FAR_FUTURE_MS)
		await move
	}

	function turnBetween(from: DemoPose, to: DemoPose): number {
		const radians = orientationVectorToQuaternion(from).angleTo(orientationVectorToQuaternion(to))
		return MathUtils.radToDeg(radians)
	}

	function expectSamePose(actual: DemoPose, expected: DemoPose): void {
		expect(actual.x).toBeCloseTo(expected.x, SAME_POSE_DIGITS)
		expect(actual.y).toBeCloseTo(expected.y, SAME_POSE_DIGITS)
		expect(actual.z).toBeCloseTo(expected.z, SAME_POSE_DIGITS)
		expect(turnBetween(actual, expected)).toBeCloseTo(0, ANGLE_DIGITS)
	}

	async function expectCode(call: Promise<unknown>, code: Code): Promise<void> {
		const error = ConnectError.from(await call.catch((reason: unknown) => reason))
		expect(error.code).toBe(code)
	}

	it('turns the joints to their targets', async () => {
		await arrive(arm.moveToJointPositions(TARGET_JOINT_DEGREES))

		await expect(readJoints()).resolves.toEqual(TARGET_JOINT_DEGREES)
	})

	it.each(AXES)('jogs 10 mm along %s and changes nothing else', async (axis) => {
		const start = await readPose()
		const goal = composeJogGoal(
			start,
			{ kind: 'translate', axis, millimeters: JOG_MILLIMETERS },
			WORLD_FRAME
		)

		await arrive(arm.moveToPosition(goal))

		const end = await readPose()
		for (const other of AXES) {
			const travelMm = other === axis ? JOG_MILLIMETERS : 0
			expect(end[other] - start[other]).toBeCloseTo(travelMm, POSITION_DIGITS)
		}
		expect(turnBetween(start, end)).toBeCloseTo(0, ANGLE_DIGITS)
	})

	it.each(AXES)('jogs 5 degrees about %s in place', async (axis) => {
		const start = await readPose()
		const goal = composeJogGoal(start, { kind: 'rotate', axis, degrees: JOG_DEGREES }, WORLD_FRAME)

		await arrive(arm.moveToPosition(goal))

		const end = await readPose()
		expect(turnBetween(start, end)).toBeCloseTo(JOG_DEGREES, ANGLE_DIGITS)
		expect(turnBetween(end, goal)).toBeCloseTo(0, ANGLE_DIGITS)
		expect(end.x).toBeCloseTo(start.x, POSITION_DIGITS)
		expect(end.y).toBeCloseTo(start.y, POSITION_DIGITS)
		expect(end.z).toBeCloseTo(start.z, POSITION_DIGITS)
	})

	it('reports the pose of its joints halfway through a cartesian move', async () => {
		const start = await readPose()
		const move = arm.moveToPosition({
			...start,
			x: start.x - CARTESIAN_TRAVEL_MM,
			z: start.z + CARTESIAN_TRAVEL_MM,
		})
		await vi.advanceTimersByTimeAsync(ONE_TICK_MS * TICKS_TO_PARTWAY)

		const halfway = await readPose()

		await expect(arm.isMoving()).resolves.toBe(true)
		expect(halfway.z).toBeGreaterThan(start.z + 1)
		expect(halfway.z).toBeLessThan(start.z + CARTESIAN_TRAVEL_MM - 1)
		expectSamePose(halfway, forwardKinematics(await readJoints()))

		await arrive(move)
		expectSamePose(await readPose(), forwardKinematics(await readJoints()))
	})

	it('answers getPose with the end position', async () => {
		await arrive(arm.moveToJointPositions(TARGET_JOINT_DEGREES))

		const { pose } = await machine.client.getPose(demoResourceName('arm'), WORLD_FRAME)

		expect(pose).toBeDefined()
		if (pose !== undefined) {
			expectSamePose(pose, await readPose())
		}
	})

	it('reaches a pose behind it that a search from its start joints misses', async () => {
		const target = forwardKinematics(BEHIND_THE_ARM_JOINT_DEGREES)
		expect(solveInverseKinematics(target, await readJoints())).toBeUndefined()

		await arrive(arm.moveToPosition(target))

		const end = await readPose()
		expect(end.x).toBeCloseTo(target.x, POSITION_DIGITS)
		expect(end.y).toBeCloseTo(target.y, POSITION_DIGITS)
		expect(end.z).toBeCloseTo(target.z, POSITION_DIGITS)
		expect(turnBetween(end, target)).toBeCloseTo(0, ANGLE_DIGITS)
	})

	it('rejects a pose out of reach and holds still', async () => {
		const startJointDegrees = await readJoints()
		const start = await readPose()

		await expect(arm.moveToPosition({ ...start, x: OUT_OF_REACH_MM })).rejects.toThrow(
			'the pose is out of reach'
		)

		await vi.advanceTimersByTimeAsync(HALF_SECOND_MS)
		await expect(readJoints()).resolves.toEqual(startJointDegrees)
	})

	it.each([
		{ problem: 'a joint past its limit', jointDegrees: SHOULDER_PAST_LIMIT_DEGREES },
		{ problem: 'too few joints', jointDegrees: [0, 0, 0] },
	])('rejects $problem and holds still', async ({ jointDegrees }) => {
		const startJointDegrees = await readJoints()

		await expectCode(arm.moveToJointPositions(jointDegrees), Code.InvalidArgument)

		await vi.advanceTimersByTimeAsync(HALF_SECOND_MS)
		await expect(readJoints()).resolves.toEqual(startJointDegrees)
	})

	it('ends a move early on Stop and settles its call', async () => {
		const startJointDegrees = await readJoints()
		const move = arm.moveToJointPositions(TARGET_JOINT_DEGREES)
		await vi.advanceTimersByTimeAsync(HALF_SECOND_MS)
		const stoppedAt = await readJoints()

		await arm.stop()
		await move
		await vi.advanceTimersByTimeAsync(HALF_SECOND_MS)

		await expect(arm.isMoving()).resolves.toBe(false)
		await expect(readJoints()).resolves.toEqual(stoppedAt)
		expect(stoppedAt).not.toEqual(startJointDegrees)
		expect(stoppedAt).not.toEqual(TARGET_JOINT_DEGREES)
	})

	it('holds no timer while idle, before a move or after one', async () => {
		await readPose()
		await arm.getKinematics()
		await arm.getManualMode()
		expect(vi.getTimerCount()).toBe(0)

		await arrive(arm.moveToJointPositions(TARGET_JOINT_DEGREES))
		expect(vi.getTimerCount()).toBe(0)
	})

	it('settles a pending move and holds no timer after dispose', async () => {
		const move = arm.moveToJointPositions(TARGET_JOINT_DEGREES)
		await vi.advanceTimersByTimeAsync(HALF_SECOND_MS)
		expect(vi.getTimerCount()).toBe(1)

		machine.dispose()
		await move

		expect(vi.getTimerCount()).toBe(0)
	})

	it('drops the manual mode timer on dispose', async () => {
		await arm.setManualMode(true, MANUAL_MODE_SECONDS)
		expect(vi.getTimerCount()).toBe(1)

		machine.dispose()

		expect(vi.getTimerCount()).toBe(0)
	})

	it('ends a timed manual mode after its seconds', async () => {
		await arm.setManualMode(true, MANUAL_MODE_SECONDS)

		await vi.advanceTimersByTimeAsync(MANUAL_MODE_SECONDS * MILLISECONDS_PER_SECOND - 1)
		await expect(arm.getManualMode()).resolves.toBe(true)

		await vi.advanceTimersByTimeAsync(1)
		await expect(arm.getManualMode()).resolves.toBe(false)
	})

	it('keeps manual mode without a time limit until it is turned off', async () => {
		await arm.setManualMode(true, NO_TIME_LIMIT_SECONDS)

		await vi.advanceTimersByTimeAsync(FAR_FUTURE_MS)
		await expect(arm.getManualMode()).resolves.toBe(true)

		await arm.setManualMode(false)
		await expect(arm.getManualMode()).resolves.toBe(false)
	})

	it('rejects a move while in manual mode', async () => {
		await arm.setManualMode(true, NO_TIME_LIMIT_SECONDS)

		await expect(arm.moveToJointPositions(TARGET_JOINT_DEGREES)).rejects.toThrow(
			'the arm is in manual mode'
		)
	})

	it('reports the joint limits the widgets read from its kinematics', async () => {
		const kinematics = await arm.getKinematics()

		expect(collectJointPositionLimits(kinematicsOf(kinematics))).toEqual([
			{ minDegrees: -359, maxDegrees: 359 },
			{ minDegrees: -117, maxDegrees: 116 },
			{ minDegrees: -225, maxDegrees: 10 },
			{ minDegrees: -359, maxDegrees: 359 },
			{ minDegrees: -97, maxDegrees: 179 },
			{ minDegrees: -359, maxDegrees: 359 },
		])
	})
})
