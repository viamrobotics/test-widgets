import { Vector3 } from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { type DemoArm, demoArm } from '../arm/demo-arm'

const TICK_MS = 50
const MAX_TICKS = 1000

/** How far the end effector may leave its line. The waypoints are 5 mm apart, so it bows far less. */
const LINE_TOLERANCE_MM = 0.05

const LINE_TRAVEL_MM = 150

describe('demo arm straight-line move', () => {
	let arm: DemoArm

	beforeEach(() => {
		vi.useFakeTimers()
		arm = demoArm({})
	})

	afterEach(() => {
		arm.stop()
		vi.useRealTimers()
	})

	function endPosition(): Vector3 {
		const { x, y, z } = arm.endPose()
		return new Vector3(x, y, z)
	}

	async function recordPositionsUntilStill(): Promise<Vector3[]> {
		const positions: Vector3[] = []
		while (arm.isMoving() && positions.length < MAX_TICKS) {
			await vi.advanceTimersByTimeAsync(TICK_MS)
			positions.push(endPosition())
		}
		return positions
	}

	it('keeps the end effector on the line for the whole move', async () => {
		const start = arm.endPose()
		const move = arm.moveToPose({ ...start, y: start.y - LINE_TRAVEL_MM }, { isStraightLine: true })

		const positions = await recordPositionsUntilStill()
		await move

		// The line runs along y, so any x or z change is distance off it.
		const distancesMm = positions.map(({ x, z }) => Math.hypot(x - start.x, z - start.z))
		expect(positions.length).toBeGreaterThan(2)
		expect(Math.max(...distancesMm)).toBeLessThan(LINE_TOLERANCE_MM)
		expect(arm.endPose().y).toBeCloseTo(start.y - LINE_TRAVEL_MM, 1)
	})

	it('rejects before moving when a point on the line is out of reach', async () => {
		// Both ends are in reach, and the line between them passes through the arm's own base.
		const start = arm.endPose()
		const startJointDegrees = arm.jointDegrees()

		const move = arm.moveToPose({ ...start, x: -start.x, y: -start.y }, { isStraightLine: true })

		await expect(move).rejects.toThrow('the pose is out of reach')
		expect(arm.isMoving()).toBe(false)
		expect(arm.jointDegrees()).toEqual(startJointDegrees)
	})

	it('reaches the same far pose when the path is free', async () => {
		const start = arm.endPose()

		const move = arm.moveToPose({ ...start, x: -start.x, y: -start.y })
		await recordPositionsUntilStill()
		await move

		expect(arm.endPose().x).toBeCloseTo(-start.x, 1)
		expect(arm.endPose().y).toBeCloseTo(-start.y, 1)
	})
})
