import { GantryClient } from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

const X_LENGTH_MM = 400
const Y_LENGTH_MM = 300
const Z_LENGTH_MM = 200
const SPEED_MM_PER_SEC = 100
const ALL_AXES_SPEED_MM_PER_SEC = [SPEED_MM_PER_SEC, SPEED_MM_PER_SEC, SPEED_MM_PER_SEC]
const ONE_SECOND_MS = 1000
const HALF_SECOND_MS = 500
const FAR_FUTURE_MS = 60 * ONE_SECOND_MS
const MOVE_TARGET_X_MM = 100
const MOVE_TARGET_MM = [MOVE_TARGET_X_MM, 50, 20]
const OVERSHOOT_MM = 500
const BELOW_ZERO_MM = -80
const ONE_MM_PAST_END = 1
const BEYOND_TRAVEL_MM = [X_LENGTH_MM + OVERSHOOT_MM, BELOW_ZERO_MM, Z_LENGTH_MM + ONE_MM_PAST_END]

describe('demo gantry', () => {
	let machine: DemoMachine | undefined

	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		machine?.dispose()
		machine = undefined
		vi.useRealTimers()
	})

	function demoGantry() {
		machine = createDemoMachine()
		return new GantryClient(machine.client, demoResourceName('gantry'))
	}

	async function moveAndSettle(gantry: GantryClient, positions: number[], speeds: number[]) {
		const move = gantry.moveToPosition(positions, speeds)
		await vi.advanceTimersByTimeAsync(FAR_FUTURE_MS)
		await move
	}

	it('holds no timer while idle', async () => {
		const gantry = demoGantry()

		await gantry.getPosition()
		await gantry.getLengths()
		await gantry.isMoving()
		await gantry.stop()

		expect(vi.getTimerCount()).toBe(0)
	})

	it('clamps each axis target to its length', async () => {
		const gantry = demoGantry()

		await moveAndSettle(gantry, BEYOND_TRAVEL_MM, ALL_AXES_SPEED_MM_PER_SEC)

		await expect(gantry.getPosition()).resolves.toEqual([X_LENGTH_MM, 0, Z_LENGTH_MM])
	})

	it('reports moving while a move runs and holds its call until it arrives', async () => {
		const gantry = demoGantry()
		let hasResolved = false
		const move = gantry.moveToPosition(MOVE_TARGET_MM, ALL_AXES_SPEED_MM_PER_SEC).then(() => {
			hasResolved = true
		})

		await vi.advanceTimersByTimeAsync(HALF_SECOND_MS)

		await expect(gantry.isMoving()).resolves.toBe(true)
		expect(hasResolved).toBe(false)

		await vi.advanceTimersByTimeAsync(FAR_FUTURE_MS)
		await move

		expect(hasResolved).toBe(true)
		await expect(gantry.isMoving()).resolves.toBe(false)
	})

	it('ends a move early on Stop and settles its call', async () => {
		const gantry = demoGantry()
		const move = gantry.moveToPosition(MOVE_TARGET_MM, ALL_AXES_SPEED_MM_PER_SEC)
		await vi.advanceTimersByTimeAsync(HALF_SECOND_MS)
		const stoppedAt = await gantry.getPosition()

		await gantry.stop()
		await move
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS)

		await expect(gantry.isMoving()).resolves.toBe(false)
		await expect(gantry.getPosition()).resolves.toEqual(stoppedAt)
		expect(stoppedAt[0]).toBeLessThan(MOVE_TARGET_X_MM)
		expect(vi.getTimerCount()).toBe(0)
	})

	it('returns to zero on Home and reports it homed', async () => {
		const gantry = demoGantry()
		await moveAndSettle(gantry, MOVE_TARGET_MM, ALL_AXES_SPEED_MM_PER_SEC)

		const home = gantry.home()
		await vi.advanceTimersByTimeAsync(FAR_FUTURE_MS)

		await expect(home).resolves.toBe(true)
		await expect(gantry.getPosition()).resolves.toEqual([0, 0, 0])
		await expect(gantry.isMoving()).resolves.toBe(false)
	})

	it('rejects a speed that is not above zero', async () => {
		const gantry = demoGantry()

		await expect(gantry.moveToPosition(MOVE_TARGET_MM, [0, 1, 1])).rejects.toThrow()
	})

	it('clears the timer and settles a pending move on dispose', async () => {
		const gantry = demoGantry()
		let hasResolved = false
		const move = gantry.moveToPosition(MOVE_TARGET_MM, ALL_AXES_SPEED_MM_PER_SEC).then(() => {
			hasResolved = true
		})
		await vi.advanceTimersByTimeAsync(HALF_SECOND_MS)
		expect(vi.getTimerCount()).toBe(1)

		machine?.dispose()
		await move

		expect(vi.getTimerCount()).toBe(0)
		expect(hasResolved).toBe(true)
	})
})
