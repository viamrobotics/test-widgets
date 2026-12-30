import { ConnectError } from '@connectrpc/connect'
import { SwitchClient } from '@viamrobotics/sdk'
import { afterEach, describe, expect, it } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

const FIRST_POSITION = 0
const SECOND_POSITION = 1
const OUT_OF_RANGE_POSITION = 3

describe('demo switch', () => {
	let machine: DemoMachine | undefined

	afterEach(() => {
		machine?.dispose()
		machine = undefined
	})

	function demoSwitch() {
		machine = createDemoMachine()
		return new SwitchClient(machine.client, demoResourceName('switch'))
	}

	it('reads back the position it was set to', async () => {
		const switchClient = demoSwitch()
		await expect(switchClient.getPosition()).resolves.toBe(FIRST_POSITION)

		await switchClient.setPosition(SECOND_POSITION)

		await expect(switchClient.getPosition()).resolves.toBe(SECOND_POSITION)
	})

	it('rejects a position past the last one and keeps the old position', async () => {
		const switchClient = demoSwitch()

		await expect(switchClient.setPosition(OUT_OF_RANGE_POSITION)).rejects.toBeInstanceOf(
			ConnectError
		)

		await expect(switchClient.getPosition()).resolves.toBe(FIRST_POSITION)
	})
})
