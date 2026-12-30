import { EncoderClient, EncoderPositionType } from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

const TICK_PERIOD_MS = 250
const TIMER_TICKS_ADVANCED = 3

describe('demo encoder', () => {
	const machines: DemoMachine[] = []

	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		for (const machine of machines.splice(0)) {
			machine.dispose()
		}
		vi.useRealTimers()
	})

	function demoEncoder() {
		const machine = createDemoMachine()
		machines.push(machine)
		return new EncoderClient(machine.client, demoResourceName('encoder'))
	}

	it('reads 0 after ResetPosition until the next tick', async () => {
		const encoder = demoEncoder()
		await encoder.getPosition(EncoderPositionType.TICKS_COUNT)
		await vi.advanceTimersByTimeAsync(TICK_PERIOD_MS * TIMER_TICKS_ADVANCED)

		await encoder.resetPosition()
		await expect(encoder.getPosition(EncoderPositionType.TICKS_COUNT)).resolves.toEqual([
			0,
			EncoderPositionType.TICKS_COUNT,
		])

		await vi.advanceTimersByTimeAsync(TICK_PERIOD_MS)
		const [count] = await encoder.getPosition(EncoderPositionType.TICKS_COUNT)
		expect(count).toBeGreaterThan(0)
	})

	it('starts no timer before the first read', async () => {
		demoEncoder()
		await vi.advanceTimersByTimeAsync(TICK_PERIOD_MS * TIMER_TICKS_ADVANCED)

		expect(vi.getTimerCount()).toBe(0)
	})

	it('clears the timer on dispose', async () => {
		const encoder = demoEncoder()
		await encoder.getPosition(EncoderPositionType.TICKS_COUNT)
		expect(vi.getTimerCount()).toBe(1)

		for (const machine of machines) {
			machine.dispose()
		}

		expect(vi.getTimerCount()).toBe(0)
	})
})
