import { Code, ConnectError } from '@connectrpc/connect'
import { commonApi } from '@viamrobotics/sdk'
import type { ArmService } from '@viamrobotics/sdk/dist/gen/component/arm/v1/arm_connect'

import { XARM6_KINEMATICS } from '../arm/arm-kinematics'
import { demoArm } from '../arm/demo-arm'
import { defineDemoResource } from '../demo-resource'
import { IDENTITY_POSE } from '../demo-pose'

/**
 * The demo arm, a six-joint xArm6 mounted at the world origin. The motion service moves the same
 * arm, so the joints, the end position, and the frame system always agree.
 */
export const demoResource = defineDemoResource<typeof ArmService>({
	type: 'component',
	subtype: 'arm',
	service: 'viam.component.arm.v1.ArmService',
	create: (machineKey) => {
		const arm = demoArm(machineKey)

		return {
			handlers: {
				getEndPosition: () => ({ pose: arm.endPose() }),
				getJointPositions: () => ({ positions: { values: arm.jointDegrees() } }),
				moveToPosition: async ({ to }) => {
					if (to === undefined) {
						throw new ConnectError('the move needs a pose', Code.InvalidArgument)
					}
					await arm.moveToPose(to)
					return {}
				},
				moveToJointPositions: async ({ positions }) => {
					await arm.moveToJoints(positions?.values ?? [])
					return {}
				},
				stop: () => {
					arm.stop()
					return {}
				},
				isMoving: () => ({ isMoving: arm.isMoving() }),
				getKinematics: () => ({
					format: commonApi.KinematicsFileFormat.SVA,
					kinematicsData: new TextEncoder().encode(JSON.stringify(XARM6_KINEMATICS)),
				}),
				getProperties: () => ({ supportManualMode: true, supportCartesianCommands: true }),
				setManualMode: ({ manualMode, enabledFor }) => {
					arm.setManualMode(manualMode, enabledFor)
					return {}
				},
				getManualMode: () => ({ manualMode: arm.isManualMode() }),
			},
			frame: { originPose: IDENTITY_POSE, currentPose: arm.endPose },
			dispose: arm.dispose,
		}
	},
})
