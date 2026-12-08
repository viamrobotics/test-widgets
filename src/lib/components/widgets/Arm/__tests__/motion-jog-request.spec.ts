import { describe, expect, it } from 'vitest'

import type { JogPose } from '../jog-pose-goal'

import { jointGoalMoveArgs, poseGoalMoveArgs } from '../motion-jog-request'

const pose: JogPose = { x: 1, y: 2, z: 3, oX: 0, oY: 0, oZ: 1, theta: 90 }

const jointRequest = { armName: 'arm-1', currentPose: pose, jointDegrees: [0, 90, -180] }

describe('poseGoalMoveArgs', () => {
	it('moves the arm to the pose in world with a 5 second planner timeout', () => {
		const [destination, componentName, worldState, , extra] = poseGoalMoveArgs({
			armName: 'arm-1',
			goal: pose,
			isStraightLine: false,
		})

		expect(destination).toEqual({ referenceFrame: 'world', pose })
		expect(componentName).toBe('arm-1')
		expect(worldState).toBeUndefined()
		expect(extra).toEqual({ timeout: 5 })
	})

	it('forwards only the seven pose fields', () => {
		const goal = { ...pose, speed: 9 }
		const [destination] = poseGoalMoveArgs({ armName: 'arm-1', goal, isStraightLine: false })
		expect(destination).toEqual({ referenceFrame: 'world', pose })
	})

	it('sends one linear constraint for a straight line', () => {
		const constraints = poseGoalMoveArgs({
			armName: 'arm-1',
			goal: pose,
			isStraightLine: true,
		})[3]

		expect(constraints?.linearConstraint).toHaveLength(1)
	})

	it('sends no constraints otherwise', () => {
		const constraints = poseGoalMoveArgs({
			armName: 'arm-1',
			goal: pose,
			isStraightLine: false,
		})[3]

		expect(constraints).toBeUndefined()
	})
})

describe('jointGoalMoveArgs', () => {
	it('sends the current pose as the destination', () => {
		const [destination, componentName] = jointGoalMoveArgs(jointRequest)
		expect([destination, componentName]).toEqual([{ referenceFrame: 'world', pose }, 'arm-1'])
	})

	it('sends the joints as radians in goal_state with a 5 second planner timeout', () => {
		const extra = jointGoalMoveArgs(jointRequest)[4]
		expect(extra).toEqual({
			goal_state: {
				configuration: {
					'arm-1': [
						expect.closeTo(0, 10),
						expect.closeTo(Math.PI / 2, 10),
						expect.closeTo(-Math.PI, 10),
					],
				},
			},
			timeout: 5,
		})
	})

	it('sends no world state and no constraints', () => {
		expect(jointGoalMoveArgs(jointRequest).slice(2, 4)).toEqual([undefined, undefined])
	})

	it('keeps joints at 0 degrees at 0 radians', () => {
		const extra = jointGoalMoveArgs({ ...jointRequest, jointDegrees: [0, 0] })[4]
		expect(extra).toMatchObject({ goal_state: { configuration: { 'arm-1': [0, 0] } } })
	})
})
