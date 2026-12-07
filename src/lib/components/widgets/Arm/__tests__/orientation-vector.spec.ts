import { Quaternion } from 'three'
import { describe, expect, it } from 'vitest'

import {
	type OrientationVectorDegrees,
	orientationVectorToQuaternion,
	orientationVectorToRollPitchYaw,
	quaternionToOrientationVector,
} from '../orientation-vector'

const DIGITS = 5
const EDGE_DIGITS = 4
const OFF_AXIS = Math.hypot(1, 2, 2)
const POLE_TILT_INSIDE = 0.01
const POLE_TILT_OUTSIDE = 0.02

function roundTrip(orientation: OrientationVectorDegrees): OrientationVectorDegrees {
	return quaternionToOrientationVector(orientationVectorToQuaternion(orientation))
}

describe('orientation vector and quaternion', () => {
	it.each<{ name: string; orientation: OrientationVectorDegrees }>([
		{
			name: 'off-axis',
			orientation: { oX: 1 / OFF_AXIS, oY: 2 / OFF_AXIS, oZ: 2 / OFF_AXIS, theta: 40 },
		},
		{ name: '+Z with theta 30', orientation: { oX: 0, oY: 0, oZ: 1, theta: 30 } },
		{ name: '+Z with theta -45', orientation: { oX: 0, oY: 0, oZ: 1, theta: -45 } },
		{ name: '-Z with theta 30', orientation: { oX: 0, oY: 0, oZ: -1, theta: 30 } },
		{ name: '-Z with theta -60', orientation: { oX: 0, oY: 0, oZ: -1, theta: -60 } },
		{
			name: 'just inside the pole radius',
			orientation: {
				oX: Math.sin(POLE_TILT_INSIDE),
				oY: 0,
				oZ: Math.cos(POLE_TILT_INSIDE),
				theta: 30,
			},
		},
		{
			name: 'just outside the pole radius',
			orientation: {
				oX: Math.sin(POLE_TILT_OUTSIDE),
				oY: 0,
				oZ: Math.cos(POLE_TILT_OUTSIDE),
				theta: 30,
			},
		},
		{ name: 'theta near +180', orientation: { oX: 0.6, oY: 0, oZ: 0.8, theta: 179 } },
		{ name: 'theta near -180', orientation: { oX: 0.6, oY: 0, oZ: 0.8, theta: -179 } },
	])('returns the same orientation for $name', ({ orientation }) => {
		const result = roundTrip(orientation)
		expect([result.oX, result.oY, result.oZ, result.theta]).toEqual([
			expect.closeTo(orientation.oX, EDGE_DIGITS),
			expect.closeTo(orientation.oY, EDGE_DIGITS),
			expect.closeTo(orientation.oZ, EDGE_DIGITS),
			expect.closeTo(orientation.theta, EDGE_DIGITS),
		])
	})

	it.each<{ name: string; orientation: OrientationVectorDegrees; quaternion: number[] }>([
		{
			name: 'theta 90 about +Z',
			orientation: { oX: 0, oY: 0, oZ: 1, theta: 90 },
			quaternion: [0, 0, Math.SQRT1_2, Math.SQRT1_2],
		},
		{
			name: 'an axis along +X',
			orientation: { oX: 1, oY: 0, oZ: 0, theta: 0 },
			quaternion: [0, Math.SQRT1_2, 0, Math.SQRT1_2],
		},
		{
			name: 'an axis along +Y',
			orientation: { oX: 0, oY: 1, oZ: 0, theta: 0 },
			quaternion: [-0.5, 0.5, 0.5, 0.5],
		},
	])('encodes $name as the rdk quaternion', ({ orientation, quaternion }) => {
		const { x, y, z, w } = orientationVectorToQuaternion(orientation)
		expect([x, y, z, w]).toEqual(quaternion.map((value) => expect.closeTo(value, DIGITS)))
	})

	it('reads a zero axis as the identity', () => {
		const { x, y, z, w } = orientationVectorToQuaternion({ oX: 0, oY: 0, oZ: 0, theta: 0 })
		expect({ x, y, z, w }).toEqual({ x: 0, y: 0, z: 0, w: 1 })
	})

	it('normalizes a non-unit axis', () => {
		const { x, y, z, w } = orientationVectorToQuaternion({ oX: 0, oY: 0, oZ: 2, theta: 30 })
		expect([x, y, z, w]).toEqual([
			expect.closeTo(0, DIGITS),
			expect.closeTo(0, DIGITS),
			expect.closeTo(0.2588190451, DIGITS),
			expect.closeTo(0.9659258263, DIGITS),
		])
	})
})

describe('quaternionToOrientationVector', () => {
	it('decodes a literal quaternion about +Z', () => {
		const result = quaternionToOrientationVector(new Quaternion(0, 0, Math.SQRT1_2, Math.SQRT1_2))
		expect([result.oX, result.oY, result.oZ, result.theta]).toEqual([
			expect.closeTo(0, DIGITS),
			expect.closeTo(0, DIGITS),
			expect.closeTo(1, DIGITS),
			expect.closeTo(90, DIGITS),
		])
	})

	it('decodes a literal quaternion that tilts the axis to +X', () => {
		const result = quaternionToOrientationVector(new Quaternion(0, Math.SQRT1_2, 0, Math.SQRT1_2))
		expect([result.oX, result.oY, result.oZ, result.theta]).toEqual([
			expect.closeTo(1, DIGITS),
			expect.closeTo(0, DIGITS),
			expect.closeTo(0, DIGITS),
			expect.closeTo(0, DIGITS),
		])
	})
})

describe('orientationVectorToRollPitchYaw', () => {
	it('is all zero for the identity orientation', () => {
		const { roll, pitch, yaw } = orientationVectorToRollPitchYaw({
			oX: 0,
			oY: 0,
			oZ: 1,
			theta: 0,
		})

		expect([roll, pitch, yaw]).toEqual([
			expect.closeTo(0, DIGITS),
			expect.closeTo(0, DIGITS),
			expect.closeTo(0, DIGITS),
		])
	})

	it('reads theta about +Z as yaw', () => {
		const { roll, pitch, yaw } = orientationVectorToRollPitchYaw({
			oX: 0,
			oY: 0,
			oZ: 1,
			theta: 90,
		})

		expect([roll, pitch, yaw]).toEqual([
			expect.closeTo(0, DIGITS),
			expect.closeTo(0, DIGITS),
			expect.closeTo(90, DIGITS),
		])
	})

	it('reads an axis tilted toward +X as pitch', () => {
		const tilt = (30 * Math.PI) / 180
		const { roll, pitch, yaw } = orientationVectorToRollPitchYaw({
			oX: Math.sin(tilt),
			oY: 0,
			oZ: Math.cos(tilt),
			theta: 0,
		})

		expect([roll, pitch, yaw]).toEqual([
			expect.closeTo(0, DIGITS),
			expect.closeTo(30, DIGITS),
			expect.closeTo(0, DIGITS),
		])
	})

	it('reads roll and yaw together', () => {
		const { roll, pitch, yaw } = orientationVectorToRollPitchYaw({
			oX: 0.43301270189221924,
			oY: -0.25,
			oZ: 0.8660254037844386,
			theta: 90,
		})

		expect([roll, pitch, yaw]).toEqual([
			expect.closeTo(30, DIGITS),
			expect.closeTo(0, DIGITS),
			expect.closeTo(60, DIGITS),
		])
	})

	it('reads pitch 90 with no roll or yaw at the gimbal', () => {
		const { roll, pitch, yaw } = orientationVectorToRollPitchYaw({
			oX: 1,
			oY: 0,
			oZ: 0,
			theta: 0,
		})

		expect([roll, pitch, yaw]).toEqual([
			expect.closeTo(0, DIGITS),
			expect.closeTo(90, DIGITS),
			expect.closeTo(0, DIGITS),
		])
	})
})
