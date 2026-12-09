import { SensorClient } from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

const TICK_PERIOD_MS = 250
const TICKS_ADVANCED = 3

describe('demo sensor', () => {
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

	function demoSensor() {
		const machine = createDemoMachine()
		machines.push(machine)
		return new SensorClient(machine.client, demoResourceName('sensor'))
	}

	it('starts no timer before the first read', async () => {
		demoSensor()
		await vi.advanceTimersByTimeAsync(TICK_PERIOD_MS * TICKS_ADVANCED)

		expect(vi.getTimerCount()).toBe(0)
	})

	it('clears the timer on dispose', async () => {
		const sensor = demoSensor()
		await sensor.getReadings()
		expect(vi.getTimerCount()).toBe(1)

		for (const machine of machines) {
			machine.dispose()
		}

		expect(vi.getTimerCount()).toBe(0)
	})
})
