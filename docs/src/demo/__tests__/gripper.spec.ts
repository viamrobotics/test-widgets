import { GripperClient } from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

const OPEN_WIDTH_MM = 80
const GRAB_WIDTH_MM = 20
const PAST_OPEN_WIDTH_MM = 5000
const BELOW_ZERO_WIDTH_MM = -30
const SETTLE_WAIT_MS = 5000
const TICK_PERIOD_MS = 100

describe('demo gripper', () => {
	let machine: DemoMachine | undefined

	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		machine?.dispose()
		machine = undefined
		vi.useRealTimers()
	})

	function demoGripper() {
		machine = createDemoMachine()
		return new GripperClient(machine.client, demoResourceName('gripper'))
	}

	it('holds no timer while idle', async () => {
		const gripper = demoGripper()

		await gripper.isMoving()
		await gripper.isHoldingSomething()
		await gripper.getCurrentInputs()

		expect(vi.getTimerCount()).toBe(0)
	})

	it('holds something after Grab and not after Open', async () => {
		const gripper = demoGripper()

		const grab = gripper.grab()
		await vi.advanceTimersByTimeAsync(SETTLE_WAIT_MS)
		await grab
		await expect(gripper.isHoldingSomething()).resolves.toBe(true)

		const open = gripper.open()
		await vi.advanceTimersByTimeAsync(SETTLE_WAIT_MS)
		await open

		await expect(gripper.isHoldingSomething()).resolves.toBe(false)
	})

	it('clamps a GoToInputs target past the open width to the open width', async () => {
		const gripper = demoGripper()
		const grab = gripper.grab()
		await vi.advanceTimersByTimeAsync(SETTLE_WAIT_MS)
		await grab

		const move = gripper.goToInputs([PAST_OPEN_WIDTH_MM])
		await vi.advanceTimersByTimeAsync(SETTLE_WAIT_MS)
		await move

		await expect(gripper.getCurrentInputs()).resolves.toEqual([OPEN_WIDTH_MM])
	})

	it('clamps a GoToInputs target below zero to closed', async () => {
		const gripper = demoGripper()

		const move = gripper.goToInputs([BELOW_ZERO_WIDTH_MM])
		await vi.advanceTimersByTimeAsync(SETTLE_WAIT_MS)
		await move

		await expect(gripper.getCurrentInputs()).resolves.toEqual([0])
	})

	it('rejects a non-finite GoToInputs width and starts no timer', async () => {
		const gripper = demoGripper()

		await expect(gripper.goToInputs([Number.NaN])).rejects.toThrow()

		expect(vi.getTimerCount()).toBe(0)
	})

	it('reads zero percent open once a grab closes the jaws', async () => {
		const gripper = demoGripper()

		const grab = gripper.grab()
		await vi.advanceTimersByTimeAsync(SETTLE_WAIT_MS)
		await grab

		await expect(gripper.getPercentOpen()).resolves.toBe(0)
	})

	it('reaches the opening SetPercentOpen asks for', async () => {
		const gripper = demoGripper()

		const move = gripper.setPercentOpen(0.5)
		await vi.advanceTimersByTimeAsync(SETTLE_WAIT_MS)
		await move

		await expect(gripper.getPercentOpen()).resolves.toBe(0.5)
	})

	it.each([-0.1, 1.1, Number.NaN])('rejects %s percent open and starts no timer', async (value) => {
		const gripper = demoGripper()

		await expect(gripper.setPercentOpen(value)).rejects.toThrow()

		expect(vi.getTimerCount()).toBe(0)
	})

	it('ends a move early on Stop and resolves it', async () => {
		const gripper = demoGripper()
		const grab = gripper.grab()
		await vi.advanceTimersByTimeAsync(TICK_PERIOD_MS)

		await gripper.stop()

		await grab
		await expect(gripper.isMoving()).resolves.toBe(false)
		await expect(gripper.isHoldingSomething()).resolves.toBe(false)
		const [stoppedWidthMm] = await gripper.getCurrentInputs()
		expect(stoppedWidthMm).toBeLessThan(OPEN_WIDTH_MM)
		expect(stoppedWidthMm).toBeGreaterThan(GRAB_WIDTH_MM)
		expect(vi.getTimerCount()).toBe(0)
	})

	it('clears the timer and settles the pending move on dispose', async () => {
		const gripper = demoGripper()
		const grab = gripper.grab()
		await vi.advanceTimersByTimeAsync(TICK_PERIOD_MS)
		expect(vi.getTimerCount()).toBe(1)

		machine?.dispose()

		expect(vi.getTimerCount()).toBe(0)
		await expect(grab).resolves.toBeUndefined()
	})
})
