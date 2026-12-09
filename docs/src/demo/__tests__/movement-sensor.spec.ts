import { MovementSensorClient } from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

describe('demo movement sensor', () => {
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

	function demoMovementSensor() {
		const machine = createDemoMachine()
		machines.push(machine)
		return {
			machine,
			sensor: new MovementSensorClient(machine.client, demoResourceName('movement-sensor')),
		}
	}

	it('holds no timer before the first read', async () => {
		const { sensor } = demoMovementSensor()

		expect(vi.getTimerCount()).toBe(0)

		await sensor.getPosition()

		expect(vi.getTimerCount()).toBe(1)
	})

	it('clears the timer on dispose', async () => {
		const { machine, sensor } = demoMovementSensor()
		await sensor.getCompassHeading()
		expect(vi.getTimerCount()).toBe(1)

		machine.dispose()

		expect(vi.getTimerCount()).toBe(0)
	})
})
