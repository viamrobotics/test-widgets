import { Code } from '@connectrpc/connect'
import { InputControllerClient } from '@viamrobotics/sdk'
import { afterEach, describe, expect, it } from 'vitest'

import { createDemoMachine, type DemoMachine } from '../demo-machine'
import { servedResourceName } from '../demo-resources'

const PRESSED_VALUE = 1
const EVENT_TIME = { seconds: 1_800_000_000n, nanos: 0 }

describe('demo input controller', () => {
	let machine: DemoMachine | undefined

	afterEach(() => {
		machine?.dispose()
		machine = undefined
	})

	function demoInputController() {
		machine = createDemoMachine()
		return new InputControllerClient(machine.client, servedResourceName('input-controller'))
	}

	it('takes the name the web gamepad widget needs', () => {
		expect(servedResourceName('input-controller')).toBe('webgamepad')
	})

	it('keeps a triggered event as its control’s last event and leaves the others alone', async () => {
		const controller = demoInputController()
		const before = await controller.getEvents()

		await controller.triggerEvent({
			control: 'ButtonSouth',
			event: 'ButtonPress',
			value: PRESSED_VALUE,
			time: EVENT_TIME,
		})
		const after = await controller.getEvents()

		expect(after.find((event) => event.control === 'ButtonSouth')).toMatchObject({
			event: 'ButtonPress',
			value: PRESSED_VALUE,
			time: EVENT_TIME,
		})
		const others = before.filter((event) => event.control !== 'ButtonSouth')
		expect(others.length).toBeGreaterThan(0)
		expect(after.filter((event) => event.control !== 'ButtonSouth')).toEqual(others)
		expect(after).toHaveLength(before.length)
	})

	it('rejects an event without a control', async () => {
		const triggered = demoInputController().triggerEvent({
			control: '',
			event: 'ButtonPress',
			value: PRESSED_VALUE,
			time: EVENT_TIME,
		})

		await expect(triggered).rejects.toMatchObject({ code: Code.InvalidArgument })
	})
})
