import type { GetKinematicsResult, KinematicsData } from '@viamrobotics/sdk'

export type JointLimit = {
	minDegrees: number
	maxDegrees: number
}

export type OutOfBoundsSide = 'below-min' | 'above-max'

export interface KinematicsJSON {
	kinematic_param_type: string
}

interface SVAKinematicsJSON extends KinematicsJSON {
	kinematic_param_type: 'SVA'
	joints: {
		min: number
		max: number
	}[]
}

export const isOutsideJointLimit = (value: number, min: number, max: number): boolean =>
	value < min || value > max

export const getOutOfBoundsSide = (
	value: number,
	min: number,
	max: number
): OutOfBoundsSide | null => {
	if (value < min) {
		return 'below-min'
	}
	if (value > max) {
		return 'above-max'
	}
	return null
}

const isSVAKinematics = (kinematics: KinematicsJSON): kinematics is SVAKinematicsJSON =>
	kinematics.kinematic_param_type === 'SVA'

/** The kinematics in a `getKinematics` result, from the legacy shape or the one that carries meshes. */
export const kinematicsOf = (result: GetKinematicsResult): KinematicsData =>
	'kinematicsData' in result ? result.kinematicsData : result

export const getJointPositionLimits = (kinematics: KinematicsJSON): JointLimit[] => {
	if (isSVAKinematics(kinematics)) {
		return parseSVAKinematics(kinematics)
	}
	return []
}

const parseSVAKinematics = (kinematics: SVAKinematicsJSON): JointLimit[] => {
	const joints = kinematics.joints
	const limits = joints.map((joint: { min: number; max: number }) => {
		return {
			minDegrees: joint.min,
			maxDegrees: joint.max,
		}
	})
	return limits
}
