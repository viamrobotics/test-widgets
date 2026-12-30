import type { Struct, Value } from '@bufbuild/protobuf'
import { Code, ConnectError, type ServiceImpl } from '@connectrpc/connect'
import type { MotionService } from '@viamrobotics/sdk/dist/gen/service/motion/v1/motion_connect'
import { MathUtils } from 'three'

import { WORLD_FRAME } from '../../../../src/lib/components/widgets/Motion/frame-system-config'
import { demoResourceName } from '../demo-identity'
import { composePoses, type DemoPose } from '../demo-pose'
import { XARM6_KINEMATICS } from './arm-kinematics'
import { type DemoArm, demoArm } from './demo-arm'

const ARM_NAME = demoResourceName('arm')

/** How far past a limit the conversion from radians can land a joint that is at it, in degrees. */
const LIMIT_ROUNDING_DEGREES = 1e-6

const JOINT_GOAL_SHAPE_MESSAGE = 'a joint goal must be a list of radians'

type MoveHandler = ServiceImpl<typeof MotionService>['move']
type MoveRequest = Parameters<MoveHandler>[0]

function structField(struct: Struct | undefined, key: string): Struct | undefined {
	const kind = struct?.fields[key]?.kind
	return kind?.case === 'structValue' ? kind.value : undefined
}

function requireRadians({ kind }: Value): number {
	if (kind.case !== 'numberValue') {
		throw new ConnectError(JOINT_GOAL_SHAPE_MESSAGE, Code.InvalidArgument)
	}
	return kind.value
}

/** Moves an angle that is past a limit by no more than rounding back onto the limit. */
function absorbLimitRounding(degrees: number, jointIndex: number): number {
	const joint = XARM6_KINEMATICS.joints[jointIndex]
	if (joint === undefined) {
		return degrees
	}
	const nearestAllowed = MathUtils.clamp(degrees, joint.min, joint.max)
	return Math.abs(degrees - nearestAllowed) <= LIMIT_ROUNDING_DEGREES ? nearestAllowed : degrees
}

/** The arm's joint goal in degrees, or `undefined` when the request has none for the arm. */
function readJointGoal(extra: Struct | undefined): number[] | undefined {
	const configuration = structField(structField(extra, 'goal_state'), 'configuration')
	const kind = configuration?.fields[ARM_NAME]?.kind
	if (kind === undefined) {
		return undefined
	}
	if (kind.case !== 'listValue') {
		throw new ConnectError(JOINT_GOAL_SHAPE_MESSAGE, Code.InvalidArgument)
	}
	return kind.value.values.map((value, index) =>
		absorbLimitRounding(MathUtils.radToDeg(requireRadians(value)), index)
	)
}

function resolveWorldPose(destination: MoveRequest['destination'], arm: DemoArm): DemoPose {
	if (destination?.pose === undefined) {
		throw new ConnectError('the move needs a destination pose', Code.InvalidArgument)
	}
	const { referenceFrame, pose } = destination
	if (referenceFrame === WORLD_FRAME) {
		return pose
	}
	if (referenceFrame === ARM_NAME) {
		return composePoses(arm.endPose(), pose)
	}
	throw new ConnectError(`no frame named ${referenceFrame}`, Code.NotFound)
}

function startMove(
	{ componentName, constraints, destination, extra }: MoveRequest,
	arm: DemoArm
): Promise<boolean> {
	if (componentName !== ARM_NAME) {
		throw new ConnectError(
			`the demo motion service moves only ${ARM_NAME}, not ${componentName}`,
			Code.InvalidArgument
		)
	}
	const jointGoal = readJointGoal(extra)
	if (jointGoal !== undefined) {
		return arm.moveToJoints(jointGoal)
	}
	const isStraightLine = (constraints?.linearConstraint.length ?? 0) > 0
	return arm.moveToPose(resolveWorldPose(destination, arm), { isStraightLine })
}

/**
 * The motion service's `Move`, which drives the demo arm of the same machine. It answers success
 * when the arm arrives and failure when a stop ends the move early. An aborted call stops the arm.
 *
 * @param machineKey The machine the arm belongs to.
 */
export function createArmMotionHandlers(
	machineKey: object
): Pick<ServiceImpl<typeof MotionService>, 'move'> {
	const arm = demoArm(machineKey)

	return {
		move: async (request, { signal }) => {
			signal.throwIfAborted()
			const move = startMove(request, arm)
			// A released hold also sends Stop, but a caller that only aborts must not leave the arm moving.
			signal.addEventListener('abort', arm.stop)
			try {
				return { success: await move }
			} finally {
				signal.removeEventListener('abort', arm.stop)
			}
		},
	}
}
