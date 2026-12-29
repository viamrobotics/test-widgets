import { Code, ConnectError } from '@connectrpc/connect'
import { MathUtils, Vector3 } from 'three'

import {
	orientationVectorToQuaternion,
	quaternionToOrientationVector,
} from '../../../../src/lib/components/widgets/Arm/orientation-vector'
import type { DemoPose } from '../demo-pose'
import { defineSharedState } from '../shared-state'
import {
	forwardKinematics,
	isWithinJointLimits,
	solveInverseKinematics,
	XARM6_KINEMATICS,
} from './arm-kinematics'

/** Where the arm starts: bent, with the tool pointing down and slightly off vertical. */
const START_JOINT_DEGREES: readonly number[] = [15, -5, -55, 10, 50, 5]

/**
 * Where the search for a pose starts again after it fails from the current joints. The last three
 * fold the arm low with the waist at different angles, which gets past the joint limits that stop
 * a search from an upright arm. A pose out of reach costs one failed search per entry.
 */
const RETRY_JOINT_DEGREES: readonly (readonly number[])[] = [
	START_JOINT_DEGREES,
	[180, 80, -130, 180, 45, 0],
	[-135, 80, -130, 0, 0, 0],
	[0, 80, -130, 180, 45, 0],
]

/** How often the motion timer advances the arm, in milliseconds. */
const TICK_PERIOD_MS = 50

const MILLISECONDS_PER_SECOND = 1000

/** The speed of the joint that travels farthest. The others slow down to arrive with it. */
const JOINT_SPEED_DEGREES_PER_SECOND = 30

const TICK_STEP_DEGREES =
	(JOINT_SPEED_DEGREES_PER_SECOND * TICK_PERIOD_MS) / MILLISECONDS_PER_SECOND

/** The most a straight move travels between two solved waypoints, in millimeters. */
const WAYPOINT_SPACING_MM = 5

/** The most a straight move turns between two solved waypoints, in degrees. */
const WAYPOINT_SPACING_DEGREES = 2

/**
 * The most a joint may turn between two waypoints, in degrees. A larger turn means the solver
 * changed to another arm shape, which would swing the end effector off its line.
 */
const MAX_WAYPOINT_JOINT_TURN_DEGREES = 15

/** Joint angles in degrees to pass through in order, one list per waypoint. */
type JointPath = readonly (readonly number[])[]

/** The one six-joint arm of a demo machine. Its pose is always forward kinematics of its joints. */
export interface DemoArm {
	/** The current joint angles in degrees, from the base out. */
	jointDegrees(): number[]
	/** The end effector's pose, the same in the world and in the arm's own base frame. */
	endPose(): DemoPose
	isMoving(): boolean
	/**
	 * Turns every joint to its angle. The promise resolves to true when the arm arrives, or to false
	 * when something ends the move early. It rejects, and the arm holds still, for a wrong joint
	 * count, an angle outside its limits, or an arm in manual mode.
	 */
	moveToJoints(jointDegrees: readonly number[]): Promise<boolean>
	/**
	 * Moves the end effector to a pose, on a straight line when `isStraightLine` is set. It settles
	 * as `moveToJoints` does, and also rejects before any motion when the arm cannot reach the pose
	 * or a point on the line.
	 */
	moveToPose(pose: DemoPose, options?: { isStraightLine?: boolean }): Promise<boolean>
	/** Ends the current move where the arm is and settles its promise. */
	stop(): void
	isManualMode(): boolean
	/**
	 * Turns manual mode on or off. Turning it on ends the current move, and the arm rejects moves
	 * until it is off.
	 *
	 * @param enabledForSeconds When manual mode ends itself. 0 means never.
	 */
	setManualMode(isManual: boolean, enabledForSeconds: number): void
	/** Ends the current move and stops every timer. */
	dispose(): void
}

function largestTurn(from: readonly number[], to: readonly number[]): number {
	return Math.max(...to.map((degrees, index) => Math.abs(degrees - (from[index] ?? 0))))
}

function interpolateJoints(
	from: readonly number[],
	to: readonly number[],
	share: number
): number[] {
	return from.map((degrees, index) => MathUtils.lerp(degrees, to[index] ?? degrees, share))
}

function interpolatePose(from: DemoPose, to: DemoPose, share: number): DemoPose {
	const { x, y, z } = new Vector3(from.x, from.y, from.z).lerp(new Vector3(to.x, to.y, to.z), share)
	const rotation = orientationVectorToQuaternion(from).slerp(
		orientationVectorToQuaternion(to),
		share
	)
	return { x, y, z, ...quaternionToOrientationVector(rotation) }
}

function countWaypoints(from: DemoPose, to: DemoPose): number {
	const distanceMm = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z)
	const turnDegrees = MathUtils.radToDeg(
		orientationVectorToQuaternion(from).angleTo(orientationVectorToQuaternion(to))
	)
	return Math.max(
		1,
		Math.ceil(distanceMm / WAYPOINT_SPACING_MM),
		Math.ceil(turnDegrees / WAYPOINT_SPACING_DEGREES)
	)
}

function solveStraightPath(startJointDegrees: number[], target: DemoPose): JointPath | undefined {
	const startPose = forwardKinematics(startJointDegrees)
	const waypointCount = countWaypoints(startPose, target)
	const path: number[][] = []
	let previousJointDegrees = startJointDegrees

	for (let waypoint = 1; waypoint <= waypointCount; waypoint += 1) {
		const pose = interpolatePose(startPose, target, waypoint / waypointCount)
		const solution = solveInverseKinematics(pose, previousJointDegrees)
		if (
			solution === undefined ||
			largestTurn(previousJointDegrees, solution) > MAX_WAYPOINT_JOINT_TURN_DEGREES
		) {
			return undefined
		}
		path.push(solution)
		previousJointDegrees = solution
	}
	return path
}

function solveDirectPath(startJointDegrees: number[], target: DemoPose): JointPath | undefined {
	const localSolution = solveInverseKinematics(target, startJointDegrees)
	if (localSolution !== undefined) {
		return [localSolution]
	}
	const [nearestSolution] = RETRY_JOINT_DEGREES.map((seed) => solveInverseKinematics(target, seed))
		.filter((solution) => solution !== undefined)
		.toSorted(
			(left, right) => largestTurn(startJointDegrees, left) - largestTurn(startJointDegrees, right)
		)
	return nearestSolution === undefined ? undefined : [nearestSolution]
}

function requireJointsWithinLimits(jointDegrees: readonly number[]): void {
	const { joints } = XARM6_KINEMATICS
	if (jointDegrees.length !== joints.length) {
		throw new ConnectError(
			`the arm needs ${joints.length} joint positions, got ${jointDegrees.length}`,
			Code.InvalidArgument
		)
	}
	if (!isWithinJointLimits(jointDegrees)) {
		throw new ConnectError('a joint position is outside its limits', Code.InvalidArgument)
	}
}

function createDemoArm(): DemoArm {
	let currentJointDegrees = [...START_JOINT_DEGREES]
	let remainingPath: JointPath = []
	let motionTimer: ReturnType<typeof setInterval> | undefined
	let settleMove: ((hasArrived: boolean) => void) | undefined
	let isManual = false
	let manualModeTimer: ReturnType<typeof setTimeout> | undefined

	function endMove(hasArrived: boolean): void {
		clearInterval(motionTimer)
		motionTimer = undefined
		remainingPath = []
		const settle = settleMove
		settleMove = undefined
		settle?.(hasArrived)
	}

	function stop(): void {
		endMove(false)
	}

	function tick(): void {
		let stepDegrees = TICK_STEP_DEGREES
		for (const [index, waypoint] of remainingPath.entries()) {
			const turnDegrees = largestTurn(currentJointDegrees, waypoint)
			if (turnDegrees > stepDegrees) {
				currentJointDegrees = interpolateJoints(
					currentJointDegrees,
					waypoint,
					stepDegrees / turnDegrees
				)
				remainingPath = remainingPath.slice(index)
				return
			}
			currentJointDegrees = [...waypoint]
			stepDegrees -= turnDegrees
		}
		endMove(true)
	}

	function follow(path: JointPath): Promise<boolean> {
		stop()
		if (path.every((waypoint) => largestTurn(currentJointDegrees, waypoint) === 0)) {
			return Promise.resolve(true)
		}
		return new Promise((resolve) => {
			remainingPath = path
			settleMove = resolve
			motionTimer = setInterval(tick, TICK_PERIOD_MS)
		})
	}

	function requireMotorControl(): void {
		if (isManual) {
			throw new ConnectError(
				'the arm is in manual mode, so exit manual mode to move it',
				Code.FailedPrecondition
			)
		}
	}

	function clearManualModeTimer(): void {
		clearTimeout(manualModeTimer)
		manualModeTimer = undefined
	}

	return {
		jointDegrees: () => [...currentJointDegrees],
		endPose: () => forwardKinematics(currentJointDegrees),
		isMoving: () => motionTimer !== undefined,
		moveToJoints: async (jointDegrees) => {
			requireMotorControl()
			requireJointsWithinLimits(jointDegrees)
			return follow([[...jointDegrees]])
		},
		moveToPose: async (pose, { isStraightLine = false } = {}) => {
			requireMotorControl()
			const solvePath = isStraightLine ? solveStraightPath : solveDirectPath
			const path = solvePath(currentJointDegrees, pose)
			if (path === undefined) {
				const goal = isStraightLine ? 'the straight line to the pose' : 'the pose'
				throw new ConnectError(`${goal} is out of reach`, Code.OutOfRange)
			}
			return follow(path)
		},
		stop,
		isManualMode: () => isManual,
		setManualMode: (nextIsManual, enabledForSeconds) => {
			clearManualModeTimer()
			isManual = nextIsManual
			if (!nextIsManual) {
				return
			}
			stop()
			if (enabledForSeconds > 0) {
				manualModeTimer = setTimeout(() => {
					isManual = false
				}, enabledForSeconds * MILLISECONDS_PER_SECOND)
			}
		},
		dispose: () => {
			stop()
			clearManualModeTimer()
		},
	}
}

/** The demo arm of one machine, shared by the arm resource and the motion service. */
export const demoArm = defineSharedState(createDemoArm)
