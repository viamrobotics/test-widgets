import { ServoClient } from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

const START_ANGLE_DEG = 90
const TARGET_ANGLE_DEG = 37
const SETTLE_WAIT_MS = 5000
const TICK_PERIOD_MS = 100

describe('demo servo', () => {
	let machine: DemoMachine | undefined

	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		machine?.dispose()
		machine = undefined
		vi.useRealTimers()
	})

	function demoServo() {
		machine = createDemoMachine()
		return new ServoClient(machine.client, demoResourceName('servo'))
	}

	it('holds no timer while idle', async () => {
		const servo = demoServo()

		await servo.isMoving()
		await servo.getPosition()

		expect(vi.getTimerCount()).toBe(0)
	})

	it('ends a move early on Stop and resolves it', async () => {
		const servo = demoServo()
		const move = servo.move(TARGET_ANGLE_DEG)
		await vi.advanceTimersByTimeAsync(TICK_PERIOD_MS)

		await servo.stop()

		await move
		await expect(servo.isMoving()).resolves.toBe(false)
		const stoppedAngleDeg = await servo.getPosition()
		expect(stoppedAngleDeg).toBeLessThan(START_ANGLE_DEG)
		expect(stoppedAngleDeg).toBeGreaterThan(TARGET_ANGLE_DEG)
		expect(vi.getTimerCount()).toBe(0)
	})

	it('clears the timer and settles the pending move on dispose', async () => {
		const servo = demoServo()
		const move = servo.move(TARGET_ANGLE_DEG)
		await vi.advanceTimersByTimeAsync(TICK_PERIOD_MS)
		expect(vi.getTimerCount()).toBe(1)

		machine?.dispose()

		expect(vi.getTimerCount()).toBe(0)
		await expect(move).resolves.toBeUndefined()
	})
})
