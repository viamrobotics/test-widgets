import { describe, expect, it } from 'vitest'

import { forwardKinematics, solveInverseKinematics } from '../arm/arm-kinematics'

const DIGITS = 6

/** Each precision is looser than the solver's tolerances of 0.01 mm and 0.001 degrees. */
const SOLVED_POSITION_DIGITS = 1
const SOLVED_AXIS_DIGITS = 3
const SOLVED_THETA_DIGITS = 1

const BENT_JOINT_DEGREES = [15, -5, -55, 10, 50, 5]
const FAR_JOINT_DEGREES = [80, 20, -90, 40, 70, -60]

describe('demo arm forward kinematics', () => {
	// The expected values come from the link offsets by hand. With every joint at 0 the offsets add up:
	// x = 53.5 + 77.5 + 76 = 207 and z = 267 + 284.5 - 172.5 - 170 - 97 = 112, with the tool down.
	it.each([
		{
			name: 'adds the link offsets with every joint at zero',
			jointDegrees: [0, 0, 0, 0, 0, 0],
			expected: { x: 207, y: 0, z: 112, oX: 0, oY: 0, oZ: -1 },
		},
		{
			// A quarter turn about Z carries x onto y.
			name: 'swings the whole arm about the waist',
			jointDegrees: [90, 0, 0, 0, 0, 0],
			expected: { x: 0, y: 207, z: 112, oX: 0, oY: 0, oZ: -1 },
		},
		{
			// The shoulder is at z 267 and carries (207, -155). A quarter turn about Y maps (x, z) to (z, -x).
			name: 'turns everything past the shoulder about the shoulder',
			jointDegrees: [0, 90, 0, 0, 0, 0],
			expected: { x: -155, y: 0, z: 60, oX: -1, oY: 0, oZ: 0 },
		},
		{
			// The elbow is at (53.5, 551.5) and carries (153.5, -439.5). Minus a quarter turn maps (x, z) to (-z, x).
			name: 'lifts the forearm to level about the elbow',
			jointDegrees: [0, 0, -90, 0, 0, 0],
			expected: { x: 493, y: 0, z: 705, oX: 1, oY: 0, oZ: 0 },
		},
		{
			// The forearm axis is at x 131 and points down, so a quarter turn carries the wrist's 76 onto -y.
			name: 'turns the wrist offset about the downward forearm axis',
			jointDegrees: [0, 0, 0, 90, 0, 0],
			expected: { x: 131, y: -76, z: 112, oX: 0, oY: 0, oZ: -1 },
		},
	])('$name', ({ jointDegrees, expected }) => {
		const pose = forwardKinematics(jointDegrees)

		expect(pose.x).toBeCloseTo(expected.x, DIGITS)
		expect(pose.y).toBeCloseTo(expected.y, DIGITS)
		expect(pose.z).toBeCloseTo(expected.z, DIGITS)
		expect(pose.oX).toBeCloseTo(expected.oX, DIGITS)
		expect(pose.oY).toBeCloseTo(expected.oY, DIGITS)
		expect(pose.oZ).toBeCloseTo(expected.oZ, DIGITS)
	})

	it('turns only theta with the last joint', () => {
		const pose = forwardKinematics([0, 0, 0, 0, 0, 90])

		expect(pose.x).toBeCloseTo(207, DIGITS)
		expect(pose.theta).toBeCloseTo(90, DIGITS)
	})
})

describe('demo arm inverse kinematics', () => {
	it('finds joints whose forward kinematics is the target pose', () => {
		const target = forwardKinematics(FAR_JOINT_DEGREES)

		const solution = solveInverseKinematics(target, BENT_JOINT_DEGREES)
		const solved = forwardKinematics(solution ?? [])

		expect(solved.x).toBeCloseTo(target.x, SOLVED_POSITION_DIGITS)
		expect(solved.y).toBeCloseTo(target.y, SOLVED_POSITION_DIGITS)
		expect(solved.z).toBeCloseTo(target.z, SOLVED_POSITION_DIGITS)
		expect(solved.oX).toBeCloseTo(target.oX, SOLVED_AXIS_DIGITS)
		expect(solved.oY).toBeCloseTo(target.oY, SOLVED_AXIS_DIGITS)
		expect(solved.oZ).toBeCloseTo(target.oZ, SOLVED_AXIS_DIGITS)
		expect(solved.theta).toBeCloseTo(target.theta, SOLVED_THETA_DIGITS)
	})

	it('reports failure instead of a joint past its limit', () => {
		// The search leads to an elbow at 30 degrees, and the elbow's limit is 10.
		const target = forwardKinematics([0, -20, 30, 0, 40, 0])

		expect(solveInverseKinematics(target, [0, -20, 0, 0, 40, 0])).toBeUndefined()
	})

	it('reports failure for a pose past the reach of the arm', () => {
		const target = { x: 2000, y: 0, z: 300, oX: 0, oY: 0, oZ: -1, theta: 0 }

		expect(solveInverseKinematics(target, BENT_JOINT_DEGREES)).toBeUndefined()
	})
})
