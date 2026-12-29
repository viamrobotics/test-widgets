import '../../../../../app.css'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { executeButton } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../TriggerEventWidget.svelte'

const TIME_REASON = 'Enter a time such as 2026-01-31T10:00:00Z, or leave it empty.'

const halfTypedValues = [
	{ label: 'a lone minus sign', text: '-' },
	{ label: 'a dangling exponent', text: '1e' },
	{ label: 'a cleared field', text: '' },
]

function renderSubject() {
	render(Subject, { props: { partID: 'test-part', resourceName: 'test-input-controller' } })
}

function queryControl() {
	return screen.getByRole('textbox', { name: 'Control' })
}

function queryEventName() {
	return screen.getByRole('combobox', { name: 'Event' })
}

function queryValue() {
	return screen.getByRole('spinbutton', { name: 'Value' })
}

function queryTime() {
	return screen.getByRole('textbox', { name: 'Time' })
}

async function nameControl(name = 'ButtonSouth') {
	await userEvent.type(queryControl(), name)
}

async function enterValue(text: string) {
	await userEvent.clear(queryValue())
	if (text !== '') await userEvent.type(queryValue(), text)
}

async function enterTime(text: string) {
	await userEvent.click(queryTime())
	await userEvent.paste(text)
}

function sentTime() {
	const [event] = mutationCall('triggerEvent').args
	if (typeof event !== 'object' || event === null || !('time' in event)) {
		throw new Error('triggerEvent was sent no event with a time')
	}

	return event.time
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('InputController TriggerEvent widget', () => {
	afterEach(() => {
		vi.useRealTimers()
	})

	it('holds back Execute with the reason until a control is named', () => {
		renderSubject()

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(executeButton()).not.toHaveAttribute('aria-busy')
		expect(executeButton()).toHaveAccessibleDescription('Enter a control name.')
		expect(queryControl()).toHaveAccessibleDescription('')
	})

	it('sends nothing when Execute is pressed with no control named', async () => {
		renderSubject()

		await userEvent.click(executeButton())

		expect(mutationCalls()).toEqual([])
	})

	it('releases Execute once a control is named', async () => {
		renderSubject()

		await nameControl()

		expect(executeButton()).not.toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('aria-describedby')
	})

	it('does not mark Control invalid before it loses focus', async () => {
		renderSubject()

		await userEvent.click(queryControl())

		expect(queryControl()).toBeValid()
	})

	it('marks Control invalid once it loses focus while empty', async () => {
		renderSubject()

		await userEvent.click(queryControl())
		await userEvent.tab()

		expect(queryControl()).toBeInvalid()
		expect(queryControl()).toHaveAccessibleDescription('Enter a control name.')
	})

	it('clears the invalid mark on Control once a name is typed', async () => {
		renderSubject()
		await userEvent.click(queryControl())
		await userEvent.tab()

		await nameControl()

		expect(queryControl()).toBeValid()
	})

	it('marks Control and Event together when both are left empty', async () => {
		renderSubject()
		await userEvent.clear(queryEventName())
		await userEvent.click(queryControl())

		await userEvent.tab()
		await userEvent.tab()

		expect(queryControl()).toHaveAccessibleDescription('Enter a control name.')
		expect(queryEventName()).toHaveAccessibleDescription('Enter an event name.')
		expect(queryControl()).toBeInvalid()
		expect(queryEventName()).toBeInvalid()
	})

	it('marks Event invalid once it loses focus while empty', async () => {
		renderSubject()
		await nameControl('AbsoluteX')

		await userEvent.clear(queryEventName())
		await userEvent.tab()

		expect(queryEventName()).toBeInvalid()
		expect(queryEventName()).toHaveAccessibleDescription('Enter an event name.')
	})

	it.each(halfTypedValues)('holds back Execute for $label in Value', async ({ text }) => {
		renderSubject()
		await nameControl('AbsoluteX')

		await enterValue(text)

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).toHaveAccessibleDescription('Enter a value.')
	})

	it.each(halfTypedValues)(
		'sends nothing when Execute is pressed with $label in Value',
		async ({ text }) => {
			renderSubject()
			await nameControl('AbsoluteX')
			await enterValue(text)

			await userEvent.click(executeButton())

			expect(mutationCalls()).toEqual([])
		}
	)

	it.each(halfTypedValues)('leaves Value unflagged before blur for $label', async ({ text }) => {
		renderSubject()
		await nameControl('AbsoluteX')

		await enterValue(text)

		expect(queryValue()).toBeValid()
	})

	it.each(halfTypedValues)('flags Value once it loses focus with $label', async ({ text }) => {
		renderSubject()
		await nameControl('AbsoluteX')
		await enterValue(text)

		await userEvent.tab()

		expect(queryValue()).toBeInvalid()
		expect(queryValue()).toHaveAccessibleDescription('Enter a value.')
	})

	it('marks Time invalid once it loses focus holding text that is not a time', async () => {
		renderSubject()
		await nameControl()
		await enterTime('soon')

		await userEvent.tab()

		expect(queryTime()).toBeInvalid()
		expect(queryTime()).toHaveAccessibleDescription(expect.stringContaining(TIME_REASON))
	})

	it('sends one ButtonPress with value 0 by default', async () => {
		renderSubject()
		await nameControl()

		await userEvent.click(executeButton())

		expect(mutationCalls()).toHaveLength(1)
		expect(mutationCall('triggerEvent').args).toMatchObject([
			{ event: 'ButtonPress', control: 'ButtonSouth', value: 0 },
		])
	})

	it('sends the current time when the Time field is empty', async () => {
		vi.useFakeTimers({ toFake: ['Date'] })
		vi.setSystemTime(1_769_853_600_250)
		renderSubject()
		await nameControl()

		await userEvent.click(executeButton())

		expect(sentTime()).toEqual({ seconds: 1_769_853_600n, nanos: 250_000_000 })
	})

	it('trims the spaces around the control name it sends', async () => {
		renderSubject()
		await nameControl(' ButtonSouth ')

		await userEvent.click(executeButton())

		expect(mutationCall('triggerEvent').args).toMatchObject([{ control: 'ButtonSouth' }])
	})

	it('sends a typed event name the API does not list', async () => {
		renderSubject()
		await nameControl('AbsoluteX')
		await userEvent.clear(queryEventName())
		await userEvent.type(queryEventName(), 'CustomEvent')

		await userEvent.click(executeButton())

		expect(mutationCall('triggerEvent').args).toMatchObject([
			{ event: 'CustomEvent', control: 'AbsoluteX' },
		])
	})

	it.each([
		{ text: '5', value: 5 },
		{ text: '-2', value: -2 },
		{ text: '0.5', value: 0.5 },
	])('sends the value $value typed as "$text"', async ({ text, value }) => {
		renderSubject()
		await nameControl('AbsoluteX')
		await enterValue(text)

		await userEvent.click(executeButton())

		expect(mutationCall('triggerEvent').args).toMatchObject([{ value }])
	})

	it('offers the nine event names the API lists', () => {
		renderSubject()

		const list = document.querySelector(
			`#${CSS.escape(queryEventName().getAttribute('list') ?? '')}`
		)
		const names = [...(list?.querySelectorAll('option') ?? [])].map((option) => option.value)

		expect(names).toEqual([
			'AllEvents',
			'Connect',
			'Disconnect',
			'ButtonPress',
			'ButtonRelease',
			'ButtonHold',
			'ButtonChange',
			'PositionChangeAbs',
			'PositionChangeRel',
		])
	})

	it('holds back Execute for an empty event name', async () => {
		renderSubject()
		await nameControl('AbsoluteX')

		await userEvent.clear(queryEventName())

		expect(executeButton()).toHaveAccessibleDescription('Enter an event name.')
	})

	it('sends nothing when Execute is pressed with an empty event name', async () => {
		renderSubject()
		await nameControl('AbsoluteX')
		await userEvent.clear(queryEventName())

		await userEvent.click(executeButton())

		expect(mutationCalls()).toEqual([])
	})

	it.each([
		{
			label: 'with milliseconds',
			text: '2026-01-31T10:00:00.250Z',
			time: { seconds: 1_769_853_600n, nanos: 250_000_000 },
		},
		{
			label: 'with no seconds',
			text: '2026-01-31T10:05Z',
			time: { seconds: 1_769_853_900n, nanos: 0 },
		},
		{
			label: 'with an offset',
			text: '2026-01-31T12:00:00+02:00',
			time: { seconds: 1_769_853_600n, nanos: 0 },
		},
		{
			label: 'on a leap day',
			text: '2024-02-29T00:00:00Z',
			time: { seconds: 1_709_164_800n, nanos: 0 },
		},
	])('sends the typed time $label', async ({ text, time }) => {
		renderSubject()
		await nameControl()
		await enterTime(text)

		await userEvent.click(executeButton())

		expect(sentTime()).toEqual(time)
	})

	it.each(['soon', '1', '2026-01-31T10:00:00', '2026-02-30T10:00:00Z', '2026-01-31T24:00:00Z'])(
		'holds back Execute for the time "%s"',
		async (text) => {
			renderSubject()
			await nameControl()

			await enterTime(text)

			expect(executeButton()).toHaveAccessibleDescription(TIME_REASON)
		}
	)

	it.each(['soon', '2026-02-30T10:00:00Z'])(
		'sends nothing when Execute is pressed with the time "%s"',
		async (text) => {
			renderSubject()
			await nameControl()
			await enterTime(text)

			await userEvent.click(executeButton())

			expect(mutationCalls()).toEqual([])
		}
	)

	it("shows the mutation error in the section's error indicator under the TriggerEvent heading", async () => {
		renderSubject()
		await nameControl()
		await userEvent.click(executeButton())

		await mutationCall('triggerEvent').reject(new Error('trigger refused'))

		expect(screen.getByRole('heading', { name: 'TriggerEvent' })).toBeInTheDocument()
		expect(
			screen.getByRole('button', { name: 'TriggerEvent: 1 error, show details' })
		).toBeInTheDocument()
	})
})

describe('InputController TriggerEvent widget in a 320 px pane', () => {
	it('does not scroll horizontally with the longest reason marked', async () => {
		const { pane, root } = await renderInPane(Subject)
		await nameControl()
		await enterTime('soon')
		await userEvent.tab()

		await expect
			.poll(() => root.scrollWidth - root.clientWidth, { message: 'widget root overflow' })
			.toBeLessThanOrEqual(0)

		expect(queryTime(), 'the field is marked').toBeInvalid()
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
