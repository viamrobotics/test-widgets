import { MotorClient } from '@viamrobotics/sdk'
import { afterEach, describe, expect, it } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

describe('demo robot client', () => {
	let machine: DemoMachine | undefined

	afterEach(() => {
		machine?.dispose()
		machine = undefined
	})

	function demoMotor() {
		machine = createDemoMachine()
		return new MotorClient(machine.client, demoResourceName('motor'))
	}

	it('round-trips setPower through the real MotorClient', async () => {
		const motor = demoMotor()

		await motor.setPower(0.5)

		await expect(motor.isPowered()).resolves.toEqual([true, 0.5])
		await expect(motor.isMoving()).resolves.toBe(true)
	})

	it('reports the motor off after stop', async () => {
		const motor = demoMotor()
		await motor.setPower(0.5)

		await motor.stop()

		await expect(motor.isPowered()).resolves.toEqual([false, 0])
		await expect(motor.isMoving()).resolves.toBe(false)
	})

	it('lists the demo motor as a ready resource on a running machine', async () => {
		machine = createDemoMachine()

		const status = await machine.client.getMachineStatus()

		expect(status.resources.map(({ name }) => name?.name)).toContain(demoResourceName('motor'))
	})
})
