import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { BoardClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	mutationCalls,
	queryRequests,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { flushSync, tick } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../BoardPinRow.svelte'
import SetGpio from '../SetGpioWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

type PolledMethod = 'getPWM' | 'getPWMFrequency'

const POLL_MS = 1000
const STORAGE_KEY = 'board-controls/test-part/test-board/pins'
const BUSY_REASON = 'Wait for the call in flight on this pin to finish.'
const FREQUENCY_REASON = 'Enter a whole number of hertz.'
const DUTY_HINT = 'Enter a duty cycle from 0 to 100.'
const ERROR_INDICATOR = 'Pin: 1 error, copy to clipboard'

const stageBoard = () => {
	stageQuery(BoardClient, 'getPWM', { data: 0.5 })
	stageQuery(BoardClient, 'getPWMFrequency', { data: 1000 })
}

const requestFor = (method: PolledMethod, pin = '11') => {
	const request = queryRequests().findLast(
		(entry) => entry.method === method && entry.args?.[0] === pin
	)
	if (request === undefined) throw new Error(`No ${method} query was created for pin ${pin}`)
	return request
}

const pollIntervalsOf = (pins: string[]) =>
	pins.flatMap((pin) => [
		requestFor('getPWM', pin).options.refetchInterval,
		requestFor('getPWMFrequency', pin).options.refetchInterval,
	])

const fetchCountsOf = (pins: string[]) =>
	pins.flatMap((pin) => [
		requestFor('getPWM', pin).fetches,
		requestFor('getPWMFrequency', pin).fetches,
	])

const renderEmpty = () => renderInPane(Subject, { resourceName: 'test-board' })

const addPin = async (pin: string) => {
	const field = screen.getByRole('textbox', { name: 'Pin' })
	await userEvent.clear(field)
	await userEvent.type(field, pin)
	await userEvent.click(screen.getByRole('button', { name: 'Add pin' }))
}

const renderWithPins = async (...pins: string[]) => {
	const result = await renderEmpty()
	for (const pin of pins) await addPin(pin)
	return result
}

const renderBesideSetGpio = async () => {
	render(InWidgetsProvider, {
		props: {
			component: [Subject, SetGpio],
			props: { partID: 'test-part', resourceName: 'test-board' },
		},
	})
	const [pinControlField, setGpioField] = screen.getAllByRole('textbox', { name: 'Pin' })
	if (!pinControlField || !setGpioField) throw new Error('Both Pin fields should render')
	await userEvent.type(pinControlField, '11')
	await userEvent.click(screen.getByRole('button', { name: 'Add pin' }))
	await userEvent.type(setGpioField, '11')
}

const rowHeadings = () =>
	screen.queryAllByRole('heading', { level: 4 }).map((heading) => heading.textContent?.trim())

const levelReadout = () => screen.getByRole('status', { name: 'Level' })

const lastStatus = () => screen.getByTestId('status-line').textContent?.trim()

const dutySlider = () => screen.getByRole('slider', { name: 'Duty cycle' })

const dutyReadout = () => screen.getByRole('spinbutton', { name: 'Duty cycle' })

const frequencyField = () => screen.getByRole('spinbutton', { name: 'Frequency' })

const setFrequencyButton = () => screen.getByRole('button', { name: 'Set frequency of pin 11' })

const button = (name: string) => screen.getByRole('button', { name })

const typeDuty = async (text: string) => {
	await userEvent.clear(dutyReadout())
	await userEvent.type(dutyReadout(), text)
}

const typeFrequency = async (text: string) => {
	await userEvent.clear(frequencyField())
	if (text !== '') await userEvent.type(frequencyField(), text)
}

const pressRangeKey = async (range: HTMLElement, value: string, isRepeat: boolean) => {
	await fireEvent.keyDown(range, { key: 'ArrowRight', repeat: isRepeat })
	await fireEvent.input(range, { target: { value } })
	await fireEvent.change(range)
}

const dragDutyTo = async (value: string) => {
	await fireEvent.pointerDown(dutySlider())
	await fireEvent.input(dutySlider(), { target: { value } })
}

const finishWrite = async (method: string) => {
	await mutationCall(method).resolve()
	await waitFor(() => {
		expect(lastStatus(), 'status once the write settles').toBe('')
	})
}

const failWrite = async (method: string) => {
	await mutationCall(method).reject(new Error('pin refused'))
}

const stageReadError = (method: PolledMethod) => {
	stageQuery(BoardClient, method, { error: new Error('no pin named 11') })
	flushSync()
}

const expectHeldBack = (target: HTMLElement, reason: string) => {
	expect(target, 'aria-disabled').toBeDisabled()
	expect(target, 'native disabled').not.toHaveAttribute('disabled')
	expect(target, 'aria-busy').not.toHaveAttribute('aria-busy', 'true')
	expect(target, 'reason').toHaveAccessibleDescription(reason)
}

interface WriteAction {
	label: string
	method: string
	press: () => Promise<void>
	failure: string
}

const WRITE_ACTIONS: WriteAction[] = [
	{
		label: 'Read',
		method: 'getGPIO',
		press: () => userEvent.click(button('Read level of pin 11')),
		failure: 'Read 11 level failed',
	},
	{
		label: 'duty cycle send',
		method: 'setPWM',
		press: () => typeDuty('30{Enter}'),
		failure: 'Set 11 duty cycle failed',
	},
	{
		label: 'frequency send',
		method: 'setPWMFrequency',
		press: () => userEvent.click(setFrequencyButton()),
		failure: 'Set 11 frequency failed',
	},
	{
		label: 'High',
		method: 'setGPIO',
		press: () => userEvent.click(button('High')),
		failure: 'Set 11 high failed',
	},
]

const pressRetryAfter = async (name: string, restage: () => void) => {
	const retry = button(name)
	retry.focus()
	restage()
	retry.click()
	await tick()
}

const failingWrite = (action: WriteAction) => async () => {
	await action.press()
	await failWrite(action.method)
}

const failingRead = (method: PolledMethod) => async () => {
	stageReadError(method)
	await tick()
}

const ERROR_SOURCES = [
	...WRITE_ACTIONS.map((action) => ({ label: action.label, fail: failingWrite(action) })),
	{ label: 'duty cycle read', fail: failingRead('getPWM') },
	{ label: 'frequency read', fail: failingRead('getPWMFrequency') },
]

interface PolledRead {
	label: string
	method: PolledMethod
	otherMethod: PolledMethod
	data: number
	control: () => HTMLElement | null
	retry: string
}

const POLLED_READS: PolledRead[] = [
	{
		label: 'duty cycle',
		method: 'getPWM',
		otherMethod: 'getPWMFrequency',
		data: 0.5,
		control: () => screen.queryByRole('slider', { name: 'Duty cycle' }),
		retry: 'Retry duty cycle of pin 11',
	},
	{
		label: 'frequency',
		method: 'getPWMFrequency',
		otherMethod: 'getPWM',
		data: 1000,
		control: () => screen.queryByRole('spinbutton', { name: 'Frequency' }),
		retry: 'Retry frequency of pin 11',
	},
]

describe('Board Pin', () => {
	beforeEach(() => {
		localStorage.clear()
		stageBoard()
	})

	describe('the polled reads', () => {
		it('shows no level until one is known', async () => {
			await renderWithPins('11')

			expect(levelReadout()).toHaveTextContent('-')
		})

		it('reads the polled duty cycle', async () => {
			await renderWithPins('11')

			expect(dutySlider()).toHaveValue('50')
		})

		it('reads the polled frequency', async () => {
			await renderWithPins('11')

			expect(frequencyField()).toHaveValue(1000)
		})

		it.each(POLLED_READS)('polls the $label every 1000 ms', async ({ method }) => {
			await renderWithPins('11')

			expect(requestFor(method).options.refetchInterval).toBe(POLL_MS)
		})

		it('says nothing on the status line while both reads work', async () => {
			await renderWithPins('11')

			expect(lastStatus()).toBe('')
		})

		it('creates no polled GetGPIO read, since a read turns the pin into an input', async () => {
			await renderWithPins('11')

			expect(
				queryRequests().filter((request) => request.method === 'getGPIO'),
				'getGPIO queries'
			).toEqual([])
			expect(mutationCalls(), 'sent calls').toEqual([])
		})
	})

	describe.each(POLLED_READS)('a failed $label read', (read) => {
		it('stops polling that read, keeps the other, and says so on the status line', async () => {
			await renderWithPins('11')

			stageReadError(read.method)

			expect(requestFor(read.method).options.refetchInterval, 'failed read poll').toBe(false)
			expect(requestFor(read.otherMethod).options.refetchInterval, 'other read poll').toBe(POLL_MS)
			expect(read.control(), 'control').not.toBeInTheDocument()
			expect(screen.queryByText('no pin named 11'), 'error text').not.toBeInTheDocument()
			expect(lastStatus(), 'status line').toBe('11 is not polling')
		})

		it('resumes polling when Retry succeeds', async () => {
			await renderWithPins('11')
			stageReadError(read.method)
			const fetchesBefore = requestFor(read.method).fetches

			await pressRetryAfter(read.retry, () => {
				stageQuery(BoardClient, read.method, { data: read.data })
			})

			await waitFor(() => {
				expect(requestFor(read.method).options.refetchInterval, 'poll interval').toBe(POLL_MS)
			})
			expect(requestFor(read.method).fetches - fetchesBefore, 'reads sent by Retry').toBe(1)
			expect(read.control(), 'control').toBeInTheDocument()
			expect(lastStatus(), 'status line').toBe('')
		})

		it('moves focus to its control when a focused Retry succeeds', async () => {
			await renderWithPins('11')
			stageReadError(read.method)

			await pressRetryAfter(read.retry, () => {
				stageQuery(BoardClient, read.method, { data: read.data })
			})

			await waitFor(() => {
				expect(read.control()).toHaveFocus()
			})
		})
	})

	describe('the level', () => {
		it.each([
			{ press: 'High', level: true },
			{ press: 'Low', level: false },
		])(
			'sends one SetGPIO for a press of $press, shows $press, and reads nothing back',
			async ({ press, level }) => {
				await renderWithPins('11')

				await userEvent.click(button(press))
				await mutationCall('setGPIO').resolve()

				await waitFor(() => {
					expect(levelReadout(), 'level').toHaveTextContent(press)
				})
				expect(mutationCall('setGPIO').args, 'sent arguments').toEqual(['11', level])
				expect(
					mutationCalls().map((call) => call.method),
					'sent methods'
				).toEqual(['setGPIO'])
			}
		)

		it('sends one GetGPIO for a press of Read and shows the level it returns', async () => {
			await renderWithPins('11')

			await userEvent.click(button('Read level of pin 11'))
			await mutationCall('getGPIO').resolve(true)

			await waitFor(() => {
				expect(levelReadout(), 'level').toHaveTextContent('High')
			})
			expect(mutationCall('getGPIO').args, 'sent arguments').toEqual(['11'])
			expect(
				mutationCalls().map((call) => call.method),
				'sent methods'
			).toEqual(['getGPIO'])
		})

		it('shows no level after a write fails', async () => {
			await renderWithPins('11')
			await userEvent.click(button('High'))
			await mutationCall('setGPIO').resolve()
			await waitFor(() => {
				expect(levelReadout(), 'level after High').toHaveTextContent('High')
			})

			await userEvent.click(button('Low'))
			await failWrite('setGPIO')

			await waitFor(() => {
				expect(levelReadout(), 'level after the failed Low').toHaveTextContent('-')
			})
		})
	})

	describe('a write in flight', () => {
		it('holds Read back and says why', async () => {
			await renderWithPins('11')
			await userEvent.click(button('High'))

			await userEvent.click(button('Read level of pin 11'))

			expectHeldBack(button('Read level of pin 11'), BUSY_REASON)
			expect(
				mutationCalls().map((call) => call.method),
				'sent methods'
			).toEqual(['setGPIO'])
			await finishWrite('setGPIO')
		})

		it('reads Sending on the status line', async () => {
			await renderWithPins('11')

			await userEvent.click(button('High'))

			expect(lastStatus()).toBe('Sending 11 high.')
			await finishWrite('setGPIO')
		})

		it('holds the other controls of the pin back', async () => {
			await renderWithPins('11')

			await userEvent.click(button('High'))

			expect(button('Low'), 'Low').toBeDisabled()
			expect(setFrequencyButton(), 'frequency Set').toBeDisabled()
			await finishWrite('setGPIO')
		})

		it('holds the duty slider back and a key step writes nothing', async () => {
			await renderWithPins('11')
			await userEvent.click(button('High'))

			expectHeldBack(dutySlider(), BUSY_REASON)
			expect(dutySlider(), 'value before').toHaveValue('50')
			dutySlider().focus()
			await userEvent.keyboard('{ArrowRight}')

			expect(dutySlider(), 'value after').toHaveValue('50')
			expect(mutationCalls().map((call) => call.method)).toEqual(['setGPIO'])
			await finishWrite('setGPIO')
		})

		it('drops a second press', async () => {
			await renderWithPins('11')
			await userEvent.click(button('High'))

			await fireEvent.click(button('Low'))

			expect(mutationCalls()).toHaveLength(1)
			await finishWrite('setGPIO')
		})

		it('enables the controls again once the write settles', async () => {
			await renderWithPins('11')
			await userEvent.click(button('High'))

			await finishWrite('setGPIO')

			expect(button('Low')).toBeEnabled()
		})

		it('leaves the controls of another pin enabled', async () => {
			await renderWithPins('11', '12')
			const pinTwo = within(screen.getByRole('group', { name: '12' }))

			await userEvent.click(
				within(screen.getByRole('group', { name: '11' })).getByRole('button', { name: 'High' })
			)

			expect(pinTwo.getByRole('button', { name: 'High' }), 'High').toBeEnabled()
			expect(pinTwo.getByRole('slider', { name: 'Duty cycle' }), 'duty cycle').toBeEnabled()
			expect(pinTwo.getByRole('button', { name: 'Set frequency of pin 12' }), 'Set').toBeEnabled()
			await finishWrite('setGPIO')
		})

		it('keeps focus in the frequency field while a write holds the pin', async () => {
			await renderWithPins('11')
			frequencyField().focus()

			await fireEvent.click(button('High'))

			expect(frequencyField()).toHaveFocus()
			await finishWrite('setGPIO')
		})

		it('rejects typing in the frequency field', async () => {
			await renderWithPins('11')
			frequencyField().focus()
			await fireEvent.click(button('High'))

			await userEvent.keyboard('5')

			expect(frequencyField()).toHaveValue(1000)
			await finishWrite('setGPIO')
		})

		it('says why the frequency field is held when another widget writes the pin', async () => {
			await renderBesideSetGpio()

			await userEvent.click(screen.getByRole('button', { name: /execute/iu }))

			expect(lastStatus(), 'status line').toBe(BUSY_REASON)
			expect(frequencyField(), 'frequency field').toHaveAttribute('readonly')
			await finishWrite('setGPIO')
		})
	})

	describe('a failed action', () => {
		it.each(WRITE_ACTIONS)('says $label failed on the status line', async (action) => {
			await renderWithPins('11')

			await action.press()
			await failWrite(action.method)

			await waitFor(() => {
				expect(lastStatus()).toBe(action.failure)
			})
		})

		it('clears the failed status on the next press', async () => {
			await renderWithPins('11')
			await userEvent.click(button('High'))
			await failWrite('setGPIO')
			await waitFor(() => {
				expect(lastStatus(), 'status after the failure').toBe('Set 11 high failed')
			})

			await userEvent.click(button('Low'))
			await finishWrite('setGPIO')

			expect(lastStatus()).toBe('')
		})

		it.each(ERROR_SOURCES)('reports a failed $label to the section indicator', async (source) => {
			await renderWithPins('11')

			await source.fail()

			expect(await screen.findByRole('button', { name: ERROR_INDICATOR })).toBeVisible()
		})
	})

	describe('the duty cycle', () => {
		it('holds the dragged value against a poll and sends nothing during the drag', async () => {
			await renderWithPins('11')

			await dragDutyTo('70')
			stageQuery(BoardClient, 'getPWM', { data: 0.2 })
			flushSync()

			expect(dutySlider(), 'shown value').toHaveValue('70')
			expect(mutationCalls(), 'sent calls').toEqual([])
		})

		it('says Release to send on the status line during a drag', async () => {
			await renderWithPins('11')

			await dragDutyTo('70')

			expect(lastStatus()).toBe('Release to send 11 duty cycle 70%')
		})

		it('sends one SetPWM with the value over 100 on release, then shows the board value', async () => {
			await renderWithPins('11')
			await dragDutyTo('70')

			await fireEvent.change(dutySlider())
			await fireEvent.pointerUp(dutySlider())
			stageQuery(BoardClient, 'getPWM', { data: 0.65 })
			await mutationCall('setPWM').resolve()

			expect(mutationCall('setPWM').args, 'sent arguments').toEqual(['11', 0.7])
			expect(mutationCalls(), 'sent calls').toHaveLength(1)
			await waitFor(() => {
				expect(dutySlider(), 'shown value after the refetch').toHaveValue('65')
			})
		})

		it('ends a drag hold on pointercancel', async () => {
			await renderWithPins('11')
			await fireEvent.pointerDown(dutySlider())
			stageQuery(BoardClient, 'getPWM', { data: 0.2 })
			flushSync()
			expect(dutySlider(), 'shown value during the drag').toHaveValue('50')

			await fireEvent.pointerCancel(window)

			expect(dutySlider(), 'shown value after the cancel').toHaveValue('20')
			expect(lastStatus(), 'status line').toBe('')
		})

		it('clamps a duty cycle typed above 100', async () => {
			await renderWithPins('11')

			await typeDuty('150')

			expect(dutySlider()).toHaveValue('100')
		})

		it('says a duty cycle typed above 100 is out of range', async () => {
			await renderWithPins('11')

			await typeDuty('150')

			expect(dutyReadout(), 'invalid').toHaveAttribute('aria-invalid', 'true')
			expect(screen.getByText(DUTY_HINT), 'hint').toBeVisible()
			expect(mutationCalls(), 'sent calls').toEqual([])
		})

		it('sends 100 for a duty cycle typed above 100 on Enter', async () => {
			await renderWithPins('11')
			await typeDuty('150')

			await userEvent.keyboard('{Enter}')

			expect(mutationCall('setPWM').args).toEqual(['11', 1])
			await finishWrite('setPWM')
		})

		it('clears the out of range hint once the clamped value sends', async () => {
			await renderWithPins('11')
			await typeDuty('150')

			await userEvent.keyboard('{Enter}')

			expect(screen.queryByText(DUTY_HINT), 'hint').not.toBeInTheDocument()
			expect(dutyReadout(), 'invalid').not.toHaveAttribute('aria-invalid')
			await finishWrite('setPWM')
		})

		it('clamps a duty cycle typed below 0 to 0 and says it is out of range', async () => {
			await renderWithPins('11')

			await typeDuty('-5')

			expect(dutySlider(), 'shown value').toHaveValue('0')
			expect(screen.getByText(DUTY_HINT), 'hint').toBeVisible()
		})

		it('steps the duty cycle by 1 for ArrowUp on the readout, and sends the step on Enter', async () => {
			await renderWithPins('11')
			dutyReadout().focus()

			await userEvent.keyboard('{ArrowUp}')

			expect(mutationCalls(), 'sent calls after the step').toEqual([])

			await userEvent.keyboard('{Enter}')

			expect(mutationCall('setPWM').args, 'sent arguments').toEqual(['11', 0.51])
			await finishWrite('setPWM')
		})

		it('sends the typed duty cycle once on Enter', async () => {
			await renderWithPins('11')

			await typeDuty('30{Enter}')

			expect(mutationCall('setPWM').args, 'sent arguments').toEqual(['11', 0.3])
			expect(mutationCalls(), 'sent calls').toHaveLength(1)
			await finishWrite('setPWM')
		})

		it('sends the typed duty cycle once when the readout loses focus', async () => {
			await renderWithPins('11')
			await typeDuty('30')

			await userEvent.tab()

			expect(mutationCall('setPWM').args, 'sent arguments').toEqual(['11', 0.3])
			expect(mutationCalls(), 'sent calls').toHaveLength(1)
			await finishWrite('setPWM')
		})

		it('sends one SetPWM when a range key is released, and none per key repeat', async () => {
			await renderWithPins('11')
			const range = dutySlider()
			range.focus()

			await pressRangeKey(range, '51', false)
			await pressRangeKey(range, '52', true)

			expect(mutationCalls(), 'sent calls while the key is held').toEqual([])

			await fireEvent.keyUp(range, { key: 'ArrowRight' })

			expect(mutationCall('setPWM').args, 'sent arguments').toEqual(['11', 0.52])
			expect(mutationCalls(), 'sent calls after the release').toHaveLength(1)
			await finishWrite('setPWM')
		})

		it('returns the shown value to the board value when another write holds the pin', async () => {
			await renderBesideSetGpio()
			await typeDuty('30')
			expect(dutySlider(), 'shown value while typing').toHaveValue('30')

			await fireEvent.click(screen.getByRole('button', { name: /execute/iu }))
			await fireEvent.keyDown(dutyReadout(), { key: 'Enter' })

			expect(dutySlider(), 'shown value').toHaveValue('50')
			expect(
				mutationCalls().map((call) => call.method),
				'sent methods'
			).toEqual(['setGPIO'])
			await finishWrite('setGPIO')
		})

		it('returns the shown value to the board value after a failed send, even while focused', async () => {
			await renderWithPins('11')
			await typeDuty('30{Enter}')
			expect(dutySlider(), 'shown value while sending').toHaveValue('30')

			await failWrite('setPWM')

			await waitFor(() => {
				expect(dutySlider(), 'shown value').toHaveValue('50')
			})
			expect(dutyReadout(), 'focus').toHaveFocus()
		})
	})

	describe('the frequency', () => {
		it('sends one SetPWMFrequency for Set and shows the frequency the refetch returns', async () => {
			await renderWithPins('11')
			await typeFrequency('250')
			const fetchesBefore = requestFor('getPWMFrequency').fetches

			await userEvent.click(setFrequencyButton())
			stageQuery(BoardClient, 'getPWMFrequency', { data: 250 })
			await mutationCall('setPWMFrequency').resolve()

			expect(mutationCall('setPWMFrequency').args, 'sent arguments').toEqual(['11', 250])
			await waitFor(() => {
				expect(frequencyField(), 'shown value after the refetch').toHaveValue(250)
			})
			expect(requestFor('getPWMFrequency').fetches - fetchesBefore, 'reads after the send').toBe(1)
		})

		it('sends for Enter in the field', async () => {
			await renderWithPins('11')

			await userEvent.type(frequencyField(), '{Enter}')

			expect(mutationCall('setPWMFrequency').args).toEqual(['11', 1000])
			await finishWrite('setPWMFrequency')
		})

		it.each([
			{ case: 'not whole hertz', typed: '1.5' },
			{ case: 'empty', typed: '' },
			{ case: 'negative', typed: '-1' },
		])('holds Set back for a frequency that is $case, and says why', async ({ typed }) => {
			await renderWithPins('11')

			await typeFrequency(typed)

			expectHeldBack(setFrequencyButton(), FREQUENCY_REASON)
		})

		it('keeps the typed frequency when a poll arrives while the field is edited', async () => {
			await renderWithPins('11')
			await typeFrequency('250')

			stageQuery(BoardClient, 'getPWMFrequency', { data: 2000 })
			flushSync()

			expect(frequencyField()).toHaveValue(250)
		})

		it('keeps the shown frequency when a poll arrives while the field is focused', async () => {
			await renderWithPins('11')
			frequencyField().focus()

			stageQuery(BoardClient, 'getPWMFrequency', { data: 2000 })
			flushSync()

			expect(frequencyField()).toHaveValue(1000)
		})
	})

	describe('the list', () => {
		it('polls nothing and shows only the Pin field until a name is added', async () => {
			await renderEmpty()

			expect(screen.getByRole('textbox', { name: 'Pin' }), 'Pin field').toBeInTheDocument()
			expect(rowHeadings(), 'rows').toEqual([])
			expect(queryRequests(), 'queries').toEqual([])
		})

		it('keeps the added names for this board after a reload', async () => {
			const { unmount } = await renderWithPins('11', '12')
			unmount()

			await renderEmpty()

			expect(rowHeadings(), 'rows').toEqual(['11', '12'])
			expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'), 'saved names').toEqual([
				'11',
				'12',
			])
		})

		it('removes the row for Remove and saves the list', async () => {
			await renderWithPins('11', '12')

			await userEvent.click(button('Remove pin 11'))

			expect(rowHeadings(), 'rows').toEqual(['12'])
			expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'), 'saved names').toEqual(['12'])
		})

		it('sends no write for Remove', async () => {
			await renderWithPins('11', '12')

			await userEvent.click(button('Remove pin 11'))

			expect(mutationCalls()).toEqual([])
		})
	})

	describe('the status line', () => {
		it('shows the latest row text across pins, and drops a removed pin text', async () => {
			await renderWithPins('11', '12')

			stageReadError('getPWM')

			expect(lastStatus(), 'with both pins stopped').toBe('12 is not polling')

			await userEvent.click(button('Remove pin 12'))

			expect(lastStatus(), 'after pin 12 is removed').toBe('11 is not polling')
		})
	})

	describe('the poll control', () => {
		it('draws one Pause and one rate picker for the list of two names', async () => {
			await renderWithPins('11', '12')

			expect(screen.getAllByRole('button', { name: 'Pause' }), 'Pause').toHaveLength(1)
			expect(screen.getAllByRole('combobox', { name: 'Updates' }), 'rate picker').toHaveLength(1)
		})

		it('stops both polled reads of every pin for Pause', async () => {
			await renderWithPins('11', '12')

			await userEvent.click(button('Pause'))

			expect(pollIntervalsOf(['11', '12'])).toEqual([false, false, false, false])
		})

		it('polls both reads of every pin again for Resume', async () => {
			await renderWithPins('11', '12')
			await userEvent.click(button('Pause'))

			await userEvent.click(button('Resume'))

			expect(pollIntervalsOf(['11', '12'])).toEqual([POLL_MS, POLL_MS, POLL_MS, POLL_MS])
		})

		it('refetches both polled reads of every pin for Refresh while paused', async () => {
			await renderWithPins('11', '12')
			await userEvent.click(button('Pause'))
			const before = fetchCountsOf(['11', '12'])

			await userEvent.click(button('Refresh'))

			expect(
				fetchCountsOf(['11', '12']).map((count, index) => count - (before[index] ?? 0))
			).toEqual([1, 1, 1, 1])
		})

		it('polls both reads of every pin at the rate the list picks', async () => {
			await renderWithPins('11', '12')

			await userEvent.click(screen.getByRole('combobox', { name: 'Updates' }))
			await userEvent.click(await screen.findByRole('option', { name: 'every 5 seconds' }))

			expect(pollIntervalsOf(['11', '12'])).toEqual([5000, 5000, 5000, 5000])
		})
	})
})
