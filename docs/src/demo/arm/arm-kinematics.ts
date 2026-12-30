import { MathUtils, Quaternion, Vector3 } from 'three'

import {
	orientationVectorToQuaternion,
	quaternionToOrientationVector,
} from '../../../../src/lib/components/widgets/Arm/orientation-vector'
import type { DemoPose } from '../demo-pose'

interface SvaVector {
	readonly x: number
	readonly y: number
	readonly z: number
}

interface SvaLink {
	readonly id: string
	readonly parent: string
	/** The offset from the parent joint, in millimeters. */
	readonly translation: SvaVector
	readonly orientation?: {
		readonly type: 'ov_degrees'
		readonly value: SvaVector & { readonly th: number }
	}
}

interface SvaJoint {
	readonly id: string
	readonly type: 'revolute'
	readonly parent: string
	readonly axis: SvaVector
	/** The upper limit, in degrees. */
	readonly max: number
	/** The lower limit, in degrees. */
	readonly min: number
}

interface SvaKinematics {
	readonly name: string
	readonly kinematic_param_type: 'SVA'
	/** The fixed links in chain order: the base, then the link that each joint carries. */
	readonly links: readonly [SvaLink, ...SvaLink[]]
	/** The joints in chain order. */
	readonly joints: readonly SvaJoint[]
}

/**
 * The UFactory xArm6 in Viam's SVA kinematics format, as `GetKinematics` reports it. The links,
 * joints, axes, and limits come from `arm/xarm6_kinematics.json` in
 * https://github.com/viam-modules/viam-ufactory-xarm, licensed under Apache 2.0. The collision
 * geometry is left out.
 */
export const XARM6_KINEMATICS: SvaKinematics = {
	name: 'xArm6',
	kinematic_param_type: 'SVA',
	links: [
		{ id: 'base', parent: 'world', translation: { x: 0, y: 0, z: 0 } },
		{ id: 'base_top', parent: 'waist', translation: { x: 0, y: 0, z: 267 } },
		{ id: 'upper_arm', parent: 'shoulder', translation: { x: 53.5, y: 0, z: 284.5 } },
		{ id: 'upper_forearm', parent: 'elbow', translation: { x: 77.5, y: 0, z: -172.5 } },
		{ id: 'lower_forearm', parent: 'forearm_rot', translation: { x: 0, y: 0, z: -170 } },
		{ id: 'wrist_link', parent: 'wrist', translation: { x: 76, y: 0, z: -97 } },
		{
			id: 'gripper_mount',
			parent: 'gripper_rot',
			translation: { x: 0, y: 0, z: 0 },
			orientation: { type: 'ov_degrees', value: { x: 0, y: 0, z: -1, th: 0 } },
		},
	],
	joints: [
		{
			id: 'waist',
			type: 'revolute',
			parent: 'base',
			axis: { x: 0, y: 0, z: 1 },
			max: 359,
			min: -359,
		},
		{
			id: 'shoulder',
			type: 'revolute',
			parent: 'base_top',
			axis: { x: 0, y: 1, z: 0 },
			max: 116,
			min: -117,
		},
		{
			id: 'elbow',
			type: 'revolute',
			parent: 'upper_arm',
			axis: { x: 0, y: 1, z: 0 },
			max: 10,
			min: -225,
		},
		{
			id: 'forearm_rot',
			type: 'revolute',
			parent: 'upper_forearm',
			axis: { x: 0, y: 0, z: -1 },
			max: 359,
			min: -359,
		},
		{
			id: 'wrist',
			type: 'revolute',
			parent: 'lower_forearm',
			axis: { x: 0, y: 1, z: 0 },
			max: 179,
			min: -97,
		},
		{
			id: 'gripper_rot',
			type: 'revolute',
			parent: 'wrist_link',
			axis: { x: 0, y: 0, z: -1 },
			max: 359,
			min: -359,
		},
	],
}

/** How far a solved position may be from its target, in millimeters. */
const POSITION_TOLERANCE_MM = 0.01

/** How far a solved orientation may be turned from its target, in degrees. */
const ANGLE_TOLERANCE_DEGREES = 0.001

const MAX_ITERATIONS = 200

/**
 * The length that weighs as much as one radian in the solver, in millimeters. It is close to the
 * arm's reach, so both halves of the error have the same scale.
 */
const LENGTH_PER_RADIAN_MM = 500

/** Keeps a step bounded near a singularity, at the cost of a few more iterations. */
const DAMPING = 0.03

/** The most position error one iteration corrects, in millimeters, so the linear model holds. */
const MAX_POSITION_STEP_MM = 100

/** The most rotation error one iteration corrects, in radians, so the linear model holds. */
const MAX_ROTATION_STEP_RADIANS = 0.4

/** A joint's place in the world frame at one arm configuration. */
interface JointPlacement {
	readonly origin: Vector3
	readonly axis: Vector3
}

interface ChainPlacement {
	readonly position: Vector3
	readonly rotation: Quaternion
	readonly joints: readonly JointPlacement[]
}

function toVector3({ x, y, z }: SvaVector): Vector3 {
	return new Vector3(x, y, z)
}

function linkRotation({ orientation }: SvaLink): Quaternion {
	if (orientation === undefined) {
		return new Quaternion()
	}
	const { x, y, z, th } = orientation.value
	return orientationVectorToQuaternion({ oX: x, oY: y, oZ: z, theta: th })
}

function placeChain(jointDegrees: readonly number[]): ChainPlacement {
	const [baseLink, ...jointLinks] = XARM6_KINEMATICS.links
	const position = toVector3(baseLink.translation)
	const rotation = linkRotation(baseLink)

	const joints = XARM6_KINEMATICS.joints.map((joint, index) => {
		const localAxis = toVector3(joint.axis)
		const placement = {
			origin: position.clone(),
			axis: localAxis.clone().applyQuaternion(rotation),
		}
		const angle = MathUtils.degToRad(jointDegrees[index] ?? 0)
		rotation.multiply(new Quaternion().setFromAxisAngle(localAxis, angle))

		const link = jointLinks[index]
		if (link !== undefined) {
			position.add(toVector3(link.translation).applyQuaternion(rotation))
			rotation.multiply(linkRotation(link))
		}
		return placement
	})

	return { position, rotation, joints }
}

/**
 * The end effector's pose in the arm's base frame, in millimeters and orientation vector degrees.
 *
 * @param jointDegrees One angle per joint, from the base out.
 */
export function forwardKinematics(jointDegrees: readonly number[]): DemoPose {
	const { position, rotation } = placeChain(jointDegrees)
	const { x, y, z } = position
	return { x, y, z, ...quaternionToOrientationVector(rotation) }
}

/** Whether there is one angle per joint and each is inside its joint's limits. */
export function isWithinJointLimits(jointDegrees: readonly number[]): boolean {
	const { joints } = XARM6_KINEMATICS
	return (
		jointDegrees.length === joints.length &&
		joints.every(({ min, max }, index) => {
			const degrees = jointDegrees[index] ?? Number.NaN
			return degrees >= min && degrees <= max
		})
	)
}

/** The shortest rotation from one orientation to another: its axis, scaled by its angle in radians. */
function rotationBetween(from: Quaternion, to: Quaternion): Vector3 {
	const difference = to.clone().multiply(from.clone().conjugate())
	// A quaternion and its negative are one rotation, and only the one with a positive w is short.
	const sign = difference.w < 0 ? -1 : 1
	const imaginary = new Vector3(difference.x, difference.y, difference.z).multiplyScalar(sign)
	const angle = 2 * Math.atan2(imaginary.length(), difference.w * sign)
	return imaginary.setLength(angle)
}

/**
 * Solves a symmetric positive definite system by elimination. Such a system needs no pivoting.
 *
 * @param rows The matrix, with the right side as each row's last value.
 */
function solvePositiveDefinite(rows: readonly (readonly number[])[]): number[] {
	const [firstRow, ...otherRows] = rows
	if (firstRow === undefined) {
		return []
	}
	const [pivot = 1, ...firstTail] = firstRow
	const reducedRows = otherRows.map(([lead = 0, ...tail]) =>
		tail.map((value, column) => value - (lead / pivot) * (firstTail[column] ?? 0))
	)
	const otherValues = solvePositiveDefinite(reducedRows)
	const rightSide = firstTail[firstTail.length - 1] ?? 0
	return [(rightSide - dotProduct(otherValues, firstTail)) / pivot, ...otherValues]
}

/** The sum of products over `left`'s length. `right` may be longer. */
function dotProduct(left: readonly number[], right: readonly number[]): number {
	return left.reduce((sum, value, index) => sum + value * (right[index] ?? 0), 0)
}

/** How the end effector moves per radian of one joint, as a scaled position then a rotation. */
function jacobianColumn({ origin, axis }: JointPlacement, endPosition: Vector3): number[] {
	const velocity = axis.clone().cross(endPosition.clone().sub(origin))
	return [...velocity.divideScalar(LENGTH_PER_RADIAN_MM).toArray(), ...axis.toArray()]
}

/** One damped least squares step toward the error, in radians per joint. */
function dampedStep(columns: readonly (readonly number[])[], error: readonly number[]): number[] {
	const rows = error.map((errorValue, row) => [
		...error.map((_, column) => {
			const product = columns.reduce(
				(sum, values) => sum + (values[row] ?? 0) * (values[column] ?? 0),
				0
			)
			return row === column ? product + DAMPING ** 2 : product
		}),
		errorValue,
	])
	const weights = solvePositiveDefinite(rows)
	return columns.map((column) => dotProduct(weights, column))
}

/**
 * Finds joint angles, in degrees, that put the end effector at `target`, by damped least squares
 * from `startJointDegrees`. Every returned angle is inside its joint's limits, and forward
 * kinematics of the result is within `POSITION_TOLERANCE_MM` and `ANGLE_TOLERANCE_DEGREES` of the
 * target. It returns `undefined` when the search does not converge, as for a pose out of reach.
 *
 * @param target The end effector's pose in the arm's base frame.
 * @param startJointDegrees Where the search starts. The nearest solution is the likely result.
 */
export function solveInverseKinematics(
	target: DemoPose,
	startJointDegrees: readonly number[]
): number[] | undefined {
	const targetPosition = toVector3(target)
	const targetRotation = orientationVectorToQuaternion(target)
	const angleTolerance = MathUtils.degToRad(ANGLE_TOLERANCE_DEGREES)
	let jointDegrees = [...startJointDegrees]

	for (let iteration = 0; iteration < MAX_ITERATIONS; iteration += 1) {
		const { position, rotation, joints } = placeChain(jointDegrees)
		const positionError = targetPosition.clone().sub(position)
		const rotationError = rotationBetween(rotation, targetRotation)
		if (
			positionError.length() <= POSITION_TOLERANCE_MM &&
			rotationError.length() <= angleTolerance
		) {
			return jointDegrees
		}

		positionError.clampLength(0, MAX_POSITION_STEP_MM).divideScalar(LENGTH_PER_RADIAN_MM)
		rotationError.clampLength(0, MAX_ROTATION_STEP_RADIANS)
		const step = dampedStep(
			joints.map((joint) => jacobianColumn(joint, position)),
			[...positionError.toArray(), ...rotationError.toArray()]
		)
		jointDegrees = XARM6_KINEMATICS.joints.map(({ min, max }, index) => {
			const nextDegrees = (jointDegrees[index] ?? 0) + MathUtils.radToDeg(step[index] ?? 0)
			return MathUtils.clamp(nextDegrees, min, max)
		})
	}

	return undefined
}
