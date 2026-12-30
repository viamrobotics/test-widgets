import { describe, expect, it } from 'vitest'

import { composePoses, type DemoPose, invertPose } from '../demo-pose'

const DIGITS = 6

/** A frame 100 mm along the parent's x, whose z axis points along the parent's x. */
const FACING_X: DemoPose = { x: 100, y: 0, z: 0, oX: 1, oY: 0, oZ: 0, theta: 0 }

const UPRIGHT_AT = (x: number, y: number, z: number): DemoPose => ({
	x,
	y,
	z,
	oX: 0,
	oY: 0,
	oZ: 1,
	theta: 0,
})

function expectPosition(pose: DemoPose, [x, y, z]: readonly [number, number, number]): void {
	expect(pose.x).toBeCloseTo(x, DIGITS)
	expect(pose.y).toBeCloseTo(y, DIGITS)
	expect(pose.z).toBeCloseTo(z, DIGITS)
}

describe('demo poses', () => {
	it('moves along the parent frame z axis, not the world z axis', () => {
		const composed = composePoses(FACING_X, UPRIGHT_AT(0, 0, 10))

		expectPosition(composed, [110, 0, 0])
	})

	it('keeps the parent orientation when the local pose is upright', () => {
		const composed = composePoses(FACING_X, UPRIGHT_AT(0, 0, 10))

		expect(composed.oX).toBeCloseTo(1, DIGITS)
		expect(composed.oZ).toBeCloseTo(0, DIGITS)
		expect(composed.theta).toBeCloseTo(0, DIGITS)
	})

	it('sees the parent origin behind a frame that moved forward', () => {
		const inverted = invertPose(FACING_X)

		expectPosition(inverted, [0, 0, -100])
	})
})
