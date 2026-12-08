import type { GetKinematicsResult, KinematicsData } from '@viamrobotics/sdk'
import type { NumberRange } from '#lib/number-range.js'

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
	joints: NumberRange[]
}

export function isOutsideJointLimit(value: number, min: number, max: number): boolean {
	return value < min || value > max
}

export function findOutOfBoundsSide(
	value: number,
	min: number,
	max: number
): OutOfBoundsSide | null {
	if (value < min) {
		return 'below-min'
	}

	if (value > max) {
		return 'above-max'
	}

	return null
}

/** The kinematics in a `getKinematics` result, from the legacy shape or the one that carries meshes. */
export function kinematicsOf(result: GetKinematicsResult): KinematicsData {
	return 'kinematicsData' in result ? result.kinematicsData : result
}

export function collectJointPositionLimits(kinematics: KinematicsJSON): JointLimit[] {
	if (isSVAKinematics(kinematics)) {
		return parseSVAKinematics(kinematics)
	}

	return []
}

function isSVAKinematics(kinematics: KinematicsJSON): kinematics is SVAKinematicsJSON {
	return kinematics.kinematic_param_type === 'SVA'
}

function parseSVAKinematics(kinematics: SVAKinematicsJSON): JointLimit[] {
	const joints = kinematics.joints
	const limits = joints.map((joint: NumberRange) => {
		return {
			minDegrees: joint.min,
			maxDegrees: joint.max,
		}
	})

	return limits
}
