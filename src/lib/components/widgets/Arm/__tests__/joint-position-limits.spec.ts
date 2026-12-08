import type { KinematicsData } from '@viamrobotics/sdk'
import type { NumberRange } from '#lib/number-range.js'

import { describe, expect, it } from 'vitest'

import {
	collectJointPositionLimits,
	findOutOfBoundsSide,
	isOutsideJointLimit,
	kinematicsOf,
} from '../joint-position-limits'

function kinematics(
	type: KinematicsData['kinematic_param_type'],
	joints: NumberRange[]
): KinematicsData {
	return {
		name: 'test-arm',
		kinematic_param_type: type,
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

describe('isOutsideJointLimit', () => {
	it.each([
		{ name: 'inside', value: 0, outside: false },
		{ name: 'at min', value: -90, outside: false },
		{ name: 'at max', value: 90, outside: false },
		{ name: 'just below min', value: -90.01, outside: true },
		{ name: 'just above max', value: 90.01, outside: true },
	])('reads a value $name as outside: $outside', ({ value, outside }) => {
		expect(isOutsideJointLimit(value, -90, 90)).toBe(outside)
	})

	it('reads every value as outside when min is greater than max', () => {
		expect([0, 90, -90, 100].map((value) => isOutsideJointLimit(value, 90, -90))).toEqual([
			true,
			true,
			true,
			true,
		])
	})
})

describe('findOutOfBoundsSide', () => {
	it('returns below-min when value is under the minimum', () => {
		expect(findOutOfBoundsSide(-91, -90, 90)).toBe('below-min')
	})

	it('returns above-max when value is over the maximum', () => {
		expect(findOutOfBoundsSide(91, -90, 90)).toBe('above-max')
	})

	it('returns null when value is in range', () => {
		expect(findOutOfBoundsSide(0, -90, 90)).toBeNull()
	})

	it.each([-90, 90])(
		'returns null at the inclusive bound %d, agreeing with isOutsideJointLimit',
		(value) => {
			expect(
				{
					side: findOutOfBoundsSide(value, -90, 90),
					outside: isOutsideJointLimit(value, -90, 90),
				},
				`bound ${value}`
			).toEqual({ side: null, outside: false })
		}
	)
})

describe('kinematicsOf', () => {
	it('returns a result without meshes as it is', () => {
		const result = kinematics('SVA', [{ min: -10, max: 10 }])

		expect(kinematicsOf(result)).toBe(result)
	})

	it('unwraps a result that carries meshes', () => {
		const inner = kinematics('SVA', [{ min: -10, max: 10 }])

		expect(kinematicsOf({ kinematicsData: inner, meshesByUrdfFilepath: {} })).toBe(inner)
	})
})

describe('collectJointPositionLimits', () => {
	it('reads the limits of an SVA arm', () => {
		const limits = collectJointPositionLimits(
			kinematics('SVA', [
				{ min: -90, max: 90 },
				{ min: -45, max: 135 },
			])
		)

		expect(limits).toEqual([
			{ minDegrees: -90, maxDegrees: 90 },
			{ minDegrees: -45, maxDegrees: 135 },
		])
	})

	it('reads no limits from a kinematics type it does not parse', () => {
		expect(collectJointPositionLimits(kinematics('URDF', [{ min: -90, max: 90 }]))).toEqual([])
	})

	it('reads no limits from an SVA result with no joints', () => {
		expect(collectJointPositionLimits(kinematics('SVA', []))).toEqual([])
	})

	it('passes a min greater than max through as it is', () => {
		expect(collectJointPositionLimits(kinematics('SVA', [{ min: 90, max: -90 }]))).toEqual([
			{ minDegrees: 90, maxDegrees: -90 },
		])
	})
})
