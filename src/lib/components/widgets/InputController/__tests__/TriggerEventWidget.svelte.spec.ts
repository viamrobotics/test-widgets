import '../../../../../app.css'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../TriggerEventWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const TIME_REASON = 'Enter a time such as 2026-01-31T10:00:00Z, or leave it empty.'

const HALF_TYPED_VALUES = [
	{ label: 'a lone minus sign', text: '-' },
	{ label: 'a dangling exponent', text: '1e' },
	{ label: 'a cleared field', text: '' },
]

const renderSubject = () =>
	render(Subject, { props: { partID: 'test-part', resourceName: 'test-input-controller' } })

const getExecute = () => screen.getByRole('button', { name: /execute/iu })
const getControl = () => screen.getByRole('textbox', { name: 'Control' })
const getEventName = () => screen.getByRole('combobox', { name: 'Event' })
const getValue = () => screen.getByRole('spinbutton', { name: 'Value' })
const getTime = () => screen.getByRole('textbox', { name: 'Time' })

const nameControl = async (name = 'ButtonSouth') => {
	await userEvent.type(getControl(), name)
}

const enterValue = async (text: string) => {
	await userEvent.clear(getValue())
	if (text !== '') await userEvent.type(getValue(), text)
}

const enterTime = async (text: string) => {
	await userEvent.click(getTime())
	await userEvent.paste(text)
}

const sentTime = () => {
	const [event] = mutationCall('triggerEvent').args
	if (typeof event !== 'object' || event === null || !('time' in event)) {
		throw new Error('triggerEvent was sent no event with a time')
	}
	return event.time
}

describe('InputController TriggerEvent widget', () => {
	afterEach(() => {
		vi.useRealTimers()
	})

	it('holds back Execute with the reason until a control is named', () => {
		renderSubject()

		expect(getExecute()).toBeDisabled()
		expect(getExecute()).not.toHaveAttribute('disabled')
		expect(getExecute()).not.toHaveAttribute('aria-busy')
		expect(getExecute()).toHaveAccessibleDescription('Enter a control name.')
		expect(getControl()).toHaveAccessibleDescription('Enter a control name.')
	})

	it('sends nothing when Execute is pressed with no control named', async () => {
		renderSubject()

		await userEvent.click(getExecute())

		expect(mutationCalls()).toEqual([])
	})

	it('releases Execute once a control is named', async () => {
		renderSubject()

		await nameControl()

		expect(getExecute()).not.toBeDisabled()
		expect(getExecute()).not.toHaveAttribute('aria-describedby')
	})

	it('does not mark Control invalid before it loses focus', async () => {
		renderSubject()

		await userEvent.click(getControl())

		expect(getControl()).toBeValid()
	})

	it('marks Control invalid once it loses focus while empty', async () => {
		renderSubject()

		await userEvent.click(getControl())
		await userEvent.tab()

		expect(getControl()).toBeInvalid()
		expect(getControl()).toHaveAccessibleDescription('Enter a control name.')
	})

	it('clears the invalid mark on Control once a name is typed', async () => {
		renderSubject()
		await userEvent.click(getControl())
		await userEvent.tab()

		await nameControl()

		expect(getControl()).toBeValid()
	})

	it('marks Event invalid once it loses focus while empty', async () => {
		renderSubject()
		await nameControl('AbsoluteX')

		await userEvent.clear(getEventName())
		await userEvent.tab()

		expect(getEventName()).toBeInvalid()
		expect(getEventName()).toHaveAccessibleDescription('Enter an event name.')
	})

	it.each(HALF_TYPED_VALUES)('holds back Execute for $label in Value', async ({ text }) => {
		renderSubject()
		await nameControl('AbsoluteX')

		await enterValue(text)

		expect(getExecute()).toBeDisabled()
		expect(getExecute()).toHaveAccessibleDescription('Enter a value.')
		expect(getValue()).toHaveAccessibleDescription('Enter a value.')
	})

	it.each(HALF_TYPED_VALUES)(
		'sends nothing when Execute is pressed with $label in Value',
		async ({ text }) => {
			renderSubject()
			await nameControl('AbsoluteX')
			await enterValue(text)

			await userEvent.click(getExecute())

			expect(mutationCalls()).toEqual([])
		}
	)

	it.each(HALF_TYPED_VALUES)('leaves Value unflagged before blur for $label', async ({ text }) => {
		renderSubject()
		await nameControl('AbsoluteX')

		await enterValue(text)

		expect(getValue()).toBeValid()
	})

	it.each(HALF_TYPED_VALUES)('flags Value once it loses focus with $label', async ({ text }) => {
		renderSubject()
		await nameControl('AbsoluteX')
		await enterValue(text)

		await userEvent.tab()

		expect(getValue()).toBeInvalid()
	})

	it('marks Time invalid once it loses focus holding text that is not a time', async () => {
		renderSubject()
		await nameControl()
		await enterTime('soon')

		await userEvent.tab()

		expect(getTime()).toBeInvalid()
		expect(getTime()).toHaveAccessibleDescription(expect.stringContaining(TIME_REASON))
	})

	it('sends one ButtonPress with value 0 by default', async () => {
		renderSubject()
		await nameControl()

		await userEvent.click(getExecute())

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

		await userEvent.click(getExecute())

		expect(sentTime()).toEqual({ seconds: 1_769_853_600n, nanos: 250_000_000 })
	})

	it('trims the spaces around the control name it sends', async () => {
		renderSubject()
		await nameControl(' ButtonSouth ')

		await userEvent.click(getExecute())

		expect(mutationCall('triggerEvent').args).toMatchObject([{ control: 'ButtonSouth' }])
	})

	it('sends a typed event name the API does not list', async () => {
		renderSubject()
		await nameControl('AbsoluteX')
		await userEvent.clear(getEventName())
		await userEvent.type(getEventName(), 'CustomEvent')

		await userEvent.click(getExecute())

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

		await userEvent.click(getExecute())

		expect(mutationCall('triggerEvent').args).toMatchObject([{ value }])
	})

	it('offers the nine event names the API lists', () => {
		renderSubject()

		const list = document.querySelector(`#${CSS.escape(getEventName().getAttribute('list') ?? '')}`)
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

		await userEvent.clear(getEventName())

		expect(getExecute()).toHaveAccessibleDescription('Enter an event name.')
	})

	it('sends nothing when Execute is pressed with an empty event name', async () => {
		renderSubject()
		await nameControl('AbsoluteX')
		await userEvent.clear(getEventName())

		await userEvent.click(getExecute())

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

		await userEvent.click(getExecute())

		expect(sentTime()).toEqual(time)
	})

	it.each(['soon', '1', '2026-01-31T10:00:00', '2026-02-30T10:00:00Z', '2026-01-31T24:00:00Z'])(
		'holds back Execute for the time "%s"',
		async (text) => {
			renderSubject()
			await nameControl()

			await enterTime(text)

			expect(getExecute()).toHaveAccessibleDescription(TIME_REASON)
		}
	)

	it.each(['soon', '2026-02-30T10:00:00Z'])(
		'sends nothing when Execute is pressed with the time "%s"',
		async (text) => {
			renderSubject()
			await nameControl()
			await enterTime(text)

			await userEvent.click(getExecute())

			expect(mutationCalls()).toEqual([])
		}
	)

	it("shows the mutation error in the section's error indicator under the TriggerEvent heading", async () => {
		renderSubject()
		await nameControl()
		await userEvent.click(getExecute())

		await mutationCall('triggerEvent').reject(new Error('trigger refused'))

		expect(screen.getByRole('heading', { name: 'TriggerEvent' })).toBeInTheDocument()
		expect(
			screen.getByRole('button', { name: 'TriggerEvent: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})

describe('InputController TriggerEvent widget in a 320 px pane', () => {
	it('does not scroll horizontally with the longest reason showing', async () => {
		const { pane, root } = await renderInPane(Subject)
		await nameControl()
		await enterTime('soon')

		await expect
			.poll(() => root.scrollWidth - root.clientWidth, { message: 'widget root overflow' })
			.toBeLessThanOrEqual(0)
		expect(screen.getByText(TIME_REASON), 'the reason is on screen').toBeInTheDocument()
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
