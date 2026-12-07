import { fireEvent, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import type { BoardPinWidgetExtraProps } from '../board-pin-widget-extra-props'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetGpioWidget.svelte'
import { missingPinReason, PIN_BUSY_REASON } from '../pin-held-back-reason'

const ERROR_INDICATOR = 'GetGPIO: 1 error, copy to clipboard'

function renderSubject(pin?: string) {
	return renderInPane<BoardPinWidgetExtraProps>(Subject, {
		props: pin === undefined ? {} : { pin },
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Board GetGPIO widget', () => {
	it('reads - before any Get, and sends nothing', async () => {
		await renderSubject()

		expect(screen.getByRole('status')).toHaveTextContent('-')
		expect(mutationCalls()).toEqual([])
	})

	it.each(['', ' '])('holds Get back with the reason while the pin is %j', async (typed) => {
		await renderSubject()
		const get = screen.getByRole('button', { name: 'Get' })

		await fireEvent.input(screen.getByRole('textbox', { name: 'Pin' }), {
			target: { value: typed },
		})

		expect(get).toBeDisabled()
		expect(get).not.toHaveAttribute('disabled')
		expect(get).not.toHaveAttribute('aria-busy')
		expect(get).toHaveAccessibleDescription(missingPinReason(true))
		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '4')
		expect(get).not.toBeDisabled()
	})

	it('sends the trimmed pin', async () => {
		await renderSubject()

		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), ' 4 ')
		await userEvent.click(screen.getByRole('button', { name: 'Get' }))

		expect(mutationCall('getGPIO').args).toEqual(['4'])
	})

	it('clears the reading when the pin changes', async () => {
		await renderSubject()

		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '4')
		await userEvent.click(screen.getByRole('button', { name: 'Get' }))
		await mutationCall('getGPIO').resolve(true)
		expect(await screen.findByText('High')).toBeInTheDocument()
		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '5')

		expect(screen.getByRole('status')).toHaveTextContent('-')
	})

	it('sends the typed pin and shows High, then Low when the board reads false', async () => {
		await renderSubject()

		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '11')
		await userEvent.click(screen.getByRole('button', { name: 'Get' }))
		expect(mutationCall('getGPIO').args).toEqual(['11'])
		await mutationCall('getGPIO').resolve(true)
		expect(await screen.findByText('High')).toBeInTheDocument()

		await userEvent.click(screen.getByRole('button', { name: 'Get' }))
		await mutationCall('getGPIO').resolve(false)

		expect(await screen.findByText('Low')).toBeInTheDocument()
	})

	it('labels the dot with the concept, not the state', async () => {
		await renderSubject()

		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '4')
		await userEvent.click(screen.getByRole('button', { name: 'Get' }))
		await mutationCall('getGPIO').resolve(true)

		expect(await screen.findByRole('img', { name: 'Pin state' })).toBeInTheDocument()
		expect(screen.getAllByText('High')).toHaveLength(1)
	})

	it('draws no Pin field, sends the passed pin and shows no hint', async () => {
		await renderSubject('7')

		expect(screen.queryByRole('textbox', { name: 'Pin' })).not.toBeInTheDocument()
		expect(screen.queryByText(missingPinReason(false))).not.toBeInTheDocument()
		await userEvent.click(screen.getByRole('button', { name: 'Get' }))

		expect(mutationCall('getGPIO').args).toEqual(['7'])
	})

	it('holds Get back with the hint for an empty passed pin', async () => {
		await renderSubject('')

		const get = screen.getByRole('button', { name: 'Get' })

		expect(get).toBeDisabled()
		expect(get).not.toHaveAttribute('disabled')
		expect(get).not.toHaveAttribute('aria-busy')
		expect(get).toHaveAccessibleDescription(missingPinReason(false))
	})

	it('drops a second Get press while the first read is in flight', async () => {
		await renderSubject()

		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '4')
		await userEvent.click(screen.getByRole('button', { name: 'Get' }))
		await userEvent.click(screen.getByRole('button', { name: 'Get' }))

		expect(mutationCalls()).toHaveLength(1)
		expect(screen.getByRole('button', { name: 'Get' })).toHaveAccessibleDescription(PIN_BUSY_REASON)
	})

	it('hides the reading when the passed pin changes', async () => {
		const { rerenderWidget } = await renderSubject('7')

		await userEvent.click(screen.getByRole('button', { name: 'Get' }))
		await mutationCall('getGPIO').resolve(true)
		expect(await screen.findByText('High')).toBeInTheDocument()
		await rerenderWidget({ pin: '8' })

		expect(screen.getByRole('status')).toHaveTextContent('-')
	})

	it("shows the mutation error in the section's error indicator", async () => {
		await renderSubject()

		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '4')
		await userEvent.click(screen.getByRole('button', { name: 'Get' }))
		await mutationCall('getGPIO').reject(new Error('pin is not readable'))

		expect(await screen.findByRole('button', { name: ERROR_INDICATOR })).toBeInTheDocument()
	})

	it('keeps the earlier reading when a later read fails', async () => {
		await renderSubject()

		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '5')
		await userEvent.click(screen.getByRole('button', { name: 'Get' }))
		await mutationCall('getGPIO').resolve(true)
		expect(await screen.findByText('High')).toBeInTheDocument()
		await userEvent.click(screen.getByRole('button', { name: 'Get' }))
		await mutationCall('getGPIO').reject(new Error('pin is not readable'))
		await screen.findByRole('button', { name: ERROR_INDICATOR })

		expect(within(screen.getByRole('status')).getByText('High')).toBeInTheDocument()
	})
})

describe('Board GetGPIO widget in a 320 px pane', () => {
	it('does not scroll horizontally with a reading shown', async () => {
		const { pane, root } = await renderSubject()
		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '11')
		await userEvent.click(screen.getByRole('button', { name: 'Get' }))
		await mutationCall('getGPIO').resolve(true)
		await screen.findByRole('img', { name: 'Pin state' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
