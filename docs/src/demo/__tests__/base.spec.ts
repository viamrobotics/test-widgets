import { BaseClient } from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

const ONE_SECOND_MS = 1000
/** Long enough that a timed move would have ended, so only an open-ended run still moves. */
const LONG_RUN_MS = 10 * ONE_SECOND_MS
const SPIN_ANGLE_DEG = 90
const SPIN_DEGS_PER_SEC = 45
const SPIN_DURATION_SECONDS = 2
const STRAIGHT_DISTANCE_MM = 500
const STRAIGHT_MM_PER_SEC = 250
const STRAIGHT_DURATION_SECONDS = 2
const HALF_POWER = 0.5
const FORWARD_VELOCITY_MM_PER_SEC = 100
const IDLE_VECTOR = { x: 0, y: 0, z: 0 }
const FORWARD_POWER = { x: 0, y: HALF_POWER, z: 0 }
const FORWARD_VELOCITY = { x: 0, y: FORWARD_VELOCITY_MM_PER_SEC, z: 0 }
/** 3.6e9 ms, past the 2^31 - 1 ms `setTimeout` limit. */
const EXTREME_SPIN_ANGLE_DEG = 360
const EXTREME_SPIN_DEGS_PER_SEC = 0.0001

describe('demo base', () => {
	let machine: DemoMachine | undefined

	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		machine?.dispose()
		machine = undefined
		vi.useRealTimers()
	})

	function demoBase() {
		machine = createDemoMachine()
		return new BaseClient(machine.client, demoResourceName('base'))
	}

	it('is idle before any mutation', async () => {
		const base = demoBase()

		await expect(base.isMoving()).resolves.toBe(false)
	})

	it('moves after SetPower and idles after Stop', async () => {
		const base = demoBase()

		await base.setPower(FORWARD_POWER, IDLE_VECTOR)
		await vi.advanceTimersByTimeAsync(LONG_RUN_MS)
		await expect(base.isMoving()).resolves.toBe(true)

		await base.stop()

		await expect(base.isMoving()).resolves.toBe(false)
	})

	it('moves after SetVelocity until zero velocity stops it', async () => {
		const base = demoBase()

		await base.setVelocity(FORWARD_VELOCITY, IDLE_VECTOR)
		await expect(base.isMoving()).resolves.toBe(true)

		await base.setVelocity(IDLE_VECTOR, IDLE_VECTOR)

		await expect(base.isMoving()).resolves.toBe(false)
	})

	it('treats an angular-only power as moving and repeated SetPower as idempotent', async () => {
		const base = demoBase()

		await base.setPower(IDLE_VECTOR, { x: 0, y: 0, z: HALF_POWER })
		await base.setPower(IDLE_VECTOR, { x: 0, y: 0, z: HALF_POWER })

		await expect(base.isMoving()).resolves.toBe(true)
		expect(vi.getTimerCount()).toBe(0)
	})

	it('holds a Spin call until the time its angle and speed imply', async () => {
		const base = demoBase()
		const onSettled = vi.fn()

		const spin = base.spin(SPIN_ANGLE_DEG, SPIN_DEGS_PER_SEC).then(onSettled)
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS)
		await expect(base.isMoving()).resolves.toBe(true)
		expect(onSettled).not.toHaveBeenCalled()
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS * (SPIN_DURATION_SECONDS - 1))
		await spin

		await expect(base.isMoving()).resolves.toBe(false)
		expect(vi.getTimerCount()).toBe(0)
	})

	it('holds a MoveStraight call until the time its distance and speed imply', async () => {
		const base = demoBase()
		const onSettled = vi.fn()

		const move = base.moveStraight(STRAIGHT_DISTANCE_MM, STRAIGHT_MM_PER_SEC).then(onSettled)
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS)
		await expect(base.isMoving()).resolves.toBe(true)
		expect(onSettled).not.toHaveBeenCalled()
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS * (STRAIGHT_DURATION_SECONDS - 1))
		await move

		await expect(base.isMoving()).resolves.toBe(false)
		expect(vi.getTimerCount()).toBe(0)
	})

	it('settles a held move and keeps moving when SetPower replaces it', async () => {
		const base = demoBase()
		const move = base.moveStraight(STRAIGHT_DISTANCE_MM, STRAIGHT_MM_PER_SEC)
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS)

		await base.setPower(FORWARD_POWER, IDLE_VECTOR)
		await move
		await vi.advanceTimersByTimeAsync(LONG_RUN_MS)

		await expect(base.isMoving()).resolves.toBe(true)
	})

	it('keeps an extreme Spin moving until Stop instead of firing its timer at once', async () => {
		const base = demoBase()

		const spin = base.spin(EXTREME_SPIN_ANGLE_DEG, EXTREME_SPIN_DEGS_PER_SEC)
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS)
		await expect(base.isMoving()).resolves.toBe(true)

		await base.stop()
		await spin

		await expect(base.isMoving()).resolves.toBe(false)
	})

	it('holds no timer while idle', async () => {
		const base = demoBase()

		await base.isMoving()
		await base.setPower(FORWARD_POWER, IDLE_VECTOR)
		await base.stop()
		const spin = base.spin(SPIN_ANGLE_DEG, SPIN_DEGS_PER_SEC)
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS)
		await base.stop()
		await spin

		expect(vi.getTimerCount()).toBe(0)
	})

	it('clears the timer and settles a held call on dispose', async () => {
		const base = demoBase()
		const spin = base.spin(SPIN_ANGLE_DEG, SPIN_DEGS_PER_SEC)
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS)
		expect(vi.getTimerCount()).toBe(1)

		machine?.dispose()
		await spin

		expect(vi.getTimerCount()).toBe(0)
	})
})
