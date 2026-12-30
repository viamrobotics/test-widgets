import { MotorClient } from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

const ONE_SECOND_MS = 1000
const NOMINAL_MAX_RPM = 120
const REVOLUTIONS_PER_SECOND_AT_60_RPM = 1
const SECONDS_PER_MINUTE = 60

describe('demo motor', () => {
	let machine: DemoMachine | undefined

	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		machine?.dispose()
		machine = undefined
		vi.useRealTimers()
	})

	function demoMotor() {
		machine = createDemoMachine()
		return new MotorClient(machine.client, demoResourceName('motor'))
	}

	/** Runs the clock past the end of a bounded move, whose call settles only then. */
	async function finish(move: Promise<void>): Promise<void> {
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS * 5)
		await move
	}

	it('holds no timer while idle', async () => {
		const motor = demoMotor()

		await motor.getPosition()
		await motor.setPower(0.5)
		await motor.stop()

		expect(vi.getTimerCount()).toBe(0)
	})

	it('reports position reporting in its properties', async () => {
		const motor = demoMotor()

		await expect(motor.getProperties()).resolves.toMatchObject({ positionReporting: true })
	})

	it('advances position while SetPower runs and stops on Stop', async () => {
		const motor = demoMotor()

		await motor.setPower(0.5)
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS)
		const moved = await motor.getPosition()
		await motor.stop()
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS)

		expect(moved).toBeCloseTo((0.5 * NOMINAL_MAX_RPM) / SECONDS_PER_MINUTE, 5)
		await expect(motor.getPosition()).resolves.toBeCloseTo(moved, 5)
		await expect(motor.isMoving()).resolves.toBe(false)
	})

	it('reports a nonzero power fraction while moving and zero after stop', async () => {
		const motor = demoMotor()
		await motor.setPower(-0.5)

		await expect(motor.isPowered()).resolves.toEqual([true, -0.5])
		await expect(motor.isMoving()).resolves.toBe(true)

		await motor.stop()

		await expect(motor.isPowered()).resolves.toEqual([false, 0])
	})

	it('runs SetRPM in its sign direction until Stop', async () => {
		const motor = demoMotor()

		await motor.setRPM(-60)
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS)

		await expect(motor.getPosition()).resolves.toBeCloseTo(-REVOLUTIONS_PER_SECOND_AT_60_RPM, 5)
		await expect(motor.isMoving()).resolves.toBe(true)
	})

	it('stops GoFor at the relative revolutions', async () => {
		const motor = demoMotor()
		await finish(motor.goTo(600, 1))

		await finish(motor.goFor(60, 2))

		await expect(motor.getPosition()).resolves.toBeCloseTo(3, 5)
		await expect(motor.isMoving()).resolves.toBe(false)
		expect(vi.getTimerCount()).toBe(0)
	})

	it.each([
		{ call: 'GoFor', start: (motor: MotorClient) => motor.goFor(60, 2) },
		{ call: 'GoTo', start: (motor: MotorClient) => motor.goTo(60, 2) },
	])('holds a $call call until the motor reaches its target', async ({ start }) => {
		const motor = demoMotor()
		const onSettled = vi.fn()

		const move = start(motor).then(onSettled)
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS)
		await expect(motor.isMoving()).resolves.toBe(true)
		expect(onSettled).not.toHaveBeenCalled()
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS)
		await move

		await expect(motor.getPosition()).resolves.toBeCloseTo(2, 5)
		await expect(motor.isMoving()).resolves.toBe(false)
	})

	it('settles a held move where Stop ends it', async () => {
		const motor = demoMotor()
		const move = motor.goFor(60, 5)
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS)

		await motor.stop()
		await move

		await expect(motor.getPosition()).resolves.toBeCloseTo(1, 5)
		await expect(motor.isMoving()).resolves.toBe(false)
	})

	it('multiplies the rpm sign and the revolutions sign in GoFor', async () => {
		const motor = demoMotor()

		await finish(motor.goFor(-60, 2))
		const reversed = await motor.getPosition()
		await finish(motor.goFor(-60, -1))

		expect(reversed).toBeCloseTo(-2, 5)
		await expect(motor.getPosition()).resolves.toBeCloseTo(-1, 5)
	})

	it('runs GoFor with zero revolutions until Stop', async () => {
		const motor = demoMotor()

		await motor.goFor(60, 0)
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS * 10)

		await expect(motor.getPosition()).resolves.toBeCloseTo(10, 5)
		await expect(motor.isMoving()).resolves.toBe(true)
	})

	it('runs GoTo to the position in either direction and stops', async () => {
		const motor = demoMotor()

		await finish(motor.goTo(60, 2))
		await expect(motor.getPosition()).resolves.toBeCloseTo(2, 5)

		await finish(motor.goTo(60, -1))

		await expect(motor.getPosition()).resolves.toBeCloseTo(-1, 5)
		await expect(motor.isMoving()).resolves.toBe(false)
	})

	it('puts the new zero at the offset from the current position after ResetZeroPosition', async () => {
		const motor = demoMotor()
		await finish(motor.goTo(60, 2))

		await motor.resetZeroPosition(0.5)

		await expect(motor.getPosition()).resolves.toBeCloseTo(-0.5, 5)
		await finish(motor.goTo(60, 1.5))
		await expect(motor.getPosition()).resolves.toBeCloseTo(1.5, 5)
	})

	it('clears the timer on dispose', async () => {
		const motor = demoMotor()
		await motor.setPower(0.5)
		expect(vi.getTimerCount()).toBe(1)

		machine?.dispose()

		expect(vi.getTimerCount()).toBe(0)
	})
})
