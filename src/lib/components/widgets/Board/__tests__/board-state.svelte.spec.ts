import type { ResourceWidget } from '#lib/resource-widget-types.js'

import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { BoardClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	mutationCalls,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Pin from '../BoardPinRow.svelte'
import PowerModeRow from '../BoardPowerModeRow.svelte'
import GetGpio from '../GetGpioWidget.svelte'
import SetGpio from '../SetGpioWidget.svelte'
import SetPowerMode from '../SetPowerModeWidget.svelte'
import WriteAnalog from '../WriteAnalogWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const PINS_STORAGE_KEY = 'board-controls/test-part/test-board/pins'
const PIN_BUSY_REASON = 'Wait for the call in flight on this pin to finish.'
const POWER_MODE_BUSY_REASON = 'Wait for the power mode call in flight to finish.'

const renderUnderOneProvider = (components: ResourceWidget[]) =>
	render(InWidgetsProvider, {
		props: {
			component: components,
			props: { partID: 'test-part', resourceName: 'test-board' },
		},
	})

const renderBoards = (components: ResourceWidget[], resourceNames: string[]) =>
	render(InWidgetsProvider, {
		props: {
			component: components.map((component, index) => ({
				component,
				props: { partID: 'test-part', resourceName: resourceNames[index] ?? 'test-board' },
			})),
			props: { partID: 'test-part', resourceName: 'test-board' },
		},
	})

const seedPins = () => {
	localStorage.setItem(PINS_STORAGE_KEY, JSON.stringify(['7', '8']))
}

const pinField = (position: number) => {
	const field = screen.getAllByRole('textbox', { name: 'Pin' }).at(position)
	if (!field) throw new Error(`No Pin field at ${position}`)
	return field
}

const pinRow = (pin: string) => within(screen.getByRole('group', { name: pin }))

const isHeldBack = (button: HTMLElement) => button.getAttribute('aria-disabled') === 'true'

const rowHeldBack = (pin: string) => {
	const row = pinRow(pin)
	return [
		row.getByRole('button', { name: 'High' }),
		row.getByRole('button', { name: 'Low' }),
		row.getByRole('button', { name: `Set frequency of pin ${pin}` }),
	].map((button) => isHeldBack(button))
}

const executeButtons = () => screen.getAllByRole('button', { name: /execute/iu })

const executeAt = (position: number) => {
	const button = executeButtons().at(position)
	if (!button) throw new Error(`No Execute button at ${position}`)
	return button
}

const execute = () => screen.getByRole('button', { name: /execute/iu })

describe('Board widgets under one WidgetsProvider', () => {
	let user: ReturnType<typeof userEvent.setup>

	beforeEach(() => {
		user = userEvent.setup()
		localStorage.clear()
		stageQuery(BoardClient, 'getPWM', { data: 0.5 })
		stageQuery(BoardClient, 'getPWMFrequency', { data: 1000 })
	})

	const enterPin = async (position: number, pin: string) => {
		await user.clear(pinField(position))
		await user.type(pinField(position), pin)
		await user.tab()
	}

	const enterHostPin = (pin: string) => enterPin(0, pin)

	it('holds GetGPIO back on pin 7 while SetGPIO writes pin 7, and sends no read', async () => {
		renderUnderOneProvider([SetGpio, GetGpio])
		await enterPin(0, '7')
		await enterPin(1, '7')

		await user.click(execute())
		const get = screen.getByRole('button', { name: 'Get' })
		await user.click(get)

		expect(get, 'Get').toHaveAttribute('aria-disabled', 'true')
		expect(
			mutationCalls().map((call) => call.method),
			'sent methods'
		).toEqual(['setGPIO'])
	})

	it("holds the Pin row's writes on pin 7 while SetGPIO writes pin 7, and leaves pin 8 live", async () => {
		seedPins()
		renderUnderOneProvider([SetGpio, Pin])
		await enterHostPin('7')

		await user.click(execute())

		expect(mutationCall('setGPIO').args, 'sent arguments').toEqual(['7', true])
		expect(rowHeldBack('7'), 'High, Low, and frequency Set on pin 7').toEqual([true, true, true])
		expect(rowHeldBack('8'), 'High, Low, and frequency Set on pin 8').toEqual([false, false, false])
	})

	it("disables SetGPIO's Execute on pin 7 while the Pin row writes pin 7, and leaves pin 8 live", async () => {
		seedPins()
		renderUnderOneProvider([SetGpio, Pin])
		await enterHostPin('7')

		await user.click(pinRow('7').getByRole('button', { name: 'High' }))

		expect(mutationCall('setGPIO').args, 'sent arguments').toEqual(['7', true])
		expect(execute(), 'Execute while pin 7 is writing').toBeDisabled()
		expect(execute(), 'Execute reason').toHaveAccessibleDescription(PIN_BUSY_REASON)

		await enterHostPin('8')

		expect(execute(), 'Execute once pin 8 is typed').toBeEnabled()
	})

	it('enables both writers on pin 7 again once the write settles', async () => {
		seedPins()
		renderUnderOneProvider([SetGpio, Pin])
		await enterHostPin('7')
		await user.click(execute())

		await mutationCall('setGPIO').resolve()

		await vi.waitFor(() => {
			expect(execute(), 'Execute').toBeEnabled()
		})
		expect(rowHeldBack('7'), 'High, Low, and frequency Set on pin 7').toEqual([false, false, false])
	})

	it('shares a pin guard between a pin typed with spaces and the same pin listed trimmed', async () => {
		seedPins()
		renderUnderOneProvider([SetGpio, Pin])
		await enterHostPin(' 7 ')

		await user.click(pinRow('7').getByRole('button', { name: 'High' }))

		expect(execute()).toBeDisabled()
	})

	it('holds a second analog writer back while one writes the same analog pin, and leaves another live', async () => {
		renderUnderOneProvider([WriteAnalog, WriteAnalog, WriteAnalog])
		await enterPin(0, 'a1')
		await enterPin(1, 'a1')
		await enterPin(2, 'a2')

		await user.click(executeAt(0))

		expect(mutationCall('writeAnalog').args, 'sent arguments').toEqual(['a1', 0])
		expect(executeAt(1), 'Execute on the same writer').toBeDisabled()
		expect(executeAt(1), 'Execute reason').toHaveAccessibleDescription(PIN_BUSY_REASON)
		expect(executeAt(2), 'Execute on another writer').toBeEnabled()
	})

	it("holds SetPowerMode's Execute back while the power mode row writes, and says why", async () => {
		renderUnderOneProvider([PowerModeRow, SetPowerMode])

		await user.click(executeAt(0))

		expect(mutationCall('setPowerMode').args, 'sent arguments').toHaveLength(1)
		expect(executeAt(1), 'SetPowerMode Execute').toBeDisabled()
		expect(executeAt(1), 'SetPowerMode reason').toHaveAccessibleDescription(POWER_MODE_BUSY_REASON)
	})

	it('keeps two boards apart, so a write on one leaves the same pin on the other live', async () => {
		renderBoards([SetGpio, SetGpio], ['board-1', 'board-2'])
		await enterPin(0, '7')
		await enterPin(1, '7')

		await user.click(executeAt(0))

		expect(mutationCall('setGPIO').name, 'board written').toBe('board-1')
		expect(executeAt(0), 'Execute on board-1').toBeDisabled()
		expect(executeAt(1), 'Execute on board-2').toBeEnabled()
	})
})
