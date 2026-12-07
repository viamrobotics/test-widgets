import type { KinematicsData } from '@viamrobotics/sdk'
import type { NumberRange } from '#lib/number-range.js'

/** Kinematics of `test-arm` with one revolute joint per range in `joints`. */
export function kinematics(joints: NumberRange[]): KinematicsData {
	return {
		name: 'test-arm',
		kinematic_param_type: 'SVA',
		joints: joints.map(({ min, max }, index) => ({
			id: `joint-${index}`,
			type: 'revolute',
			parent: 'world',
			axis: { x: 0, y: 0, z: 1 },
			min,
			max,
		})),
		links: [],
	}
}
