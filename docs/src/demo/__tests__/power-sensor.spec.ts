import { PowerSensorClient } from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

describe('demo power sensor', () => {
	const machines: DemoMachine[] = []

	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		for (const machine of machines) machine.dispose()
		machines.length = 0
		vi.useRealTimers()
	})

	function demoPowerSensor() {
		const machine = createDemoMachine()
		machines.push(machine)
		return new PowerSensorClient(machine.client, demoResourceName('power-sensor'))
	}

	it('holds no timer before the first read', async () => {
		const sensor = demoPowerSensor()
		expect(vi.getTimerCount()).toBe(0)

		await sensor.getVoltage()

		expect(vi.getTimerCount()).toBe(1)
	})

	it('clears the timer on dispose', async () => {
		const sensor = demoPowerSensor()
		await sensor.getVoltage()
		expect(vi.getTimerCount()).toBe(1)

		for (const machine of machines) machine.dispose()

		expect(vi.getTimerCount()).toBe(0)
	})
})
