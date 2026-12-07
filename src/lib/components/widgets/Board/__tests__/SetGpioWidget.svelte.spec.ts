import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { executeButton } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import type { BoardPinWidgetExtraProps } from '../board-pin-widget-extra-props'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import { missingPinReason, PIN_BUSY_REASON } from '../pin-held-back-reason'
import Subject from '../SetGpioWidget.svelte'
import SetPwmWidget from '../SetPwmWidget.svelte'

function renderSubject(pin?: string) {
	return renderInPane<BoardPinWidgetExtraProps>(Subject, {
		props: pin === undefined ? {} : { pin },
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Board SetGPIO widget', () => {
	it('draws its own Pin field and sends the typed pin with the High level by default', async () => {
		await renderSubject()

		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '11')
		await userEvent.click(executeButton())

		expect(mutationCall('setGPIO').args).toEqual(['11', true])
	})

	it('sends false after Low is chosen', async () => {
		await renderSubject()

		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '7')
		await fireEvent.click(screen.getByRole('radio', { name: 'Low' }))
		await userEvent.click(executeButton())

		expect(mutationCall('setGPIO').args).toEqual(['7', false])
	})

	it.each(['', ' '])('holds Execute back with the reason while the pin is %j', async (typed) => {
		await renderSubject()

		await fireEvent.input(screen.getByRole('textbox', { name: 'Pin' }), {
			target: { value: typed },
		})

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(executeButton()).not.toHaveAttribute('aria-busy')
		expect(executeButton()).toHaveAccessibleDescription(missingPinReason(true))
		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '4')
		expect(executeButton()).not.toBeDisabled()
	})

	it('sends the trimmed pin', async () => {
		await renderSubject()

		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), ' 4 ')
		await userEvent.click(executeButton())

		expect(mutationCall('setGPIO').args).toEqual(['4', true])
	})

	it('draws no Pin field, sends the passed pin and shows no hint', async () => {
		await renderSubject('7')

		expect(screen.queryByRole('textbox', { name: 'Pin' })).not.toBeInTheDocument()
		expect(screen.queryByText(missingPinReason(false))).not.toBeInTheDocument()
		await userEvent.click(executeButton())

		expect(mutationCall('setGPIO').args).toEqual(['7', true])
	})

	it('holds Execute back with the hint for an empty passed pin', async () => {
		await renderSubject('')

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(executeButton()).not.toHaveAttribute('aria-busy')
		expect(executeButton()).toHaveAccessibleDescription(missingPinReason(false))
	})

	it('drops a second Execute press while the first write is in flight', async () => {
		await renderSubject('7')

		await userEvent.click(executeButton())
		await userEvent.click(executeButton())

		expect(mutationCalls()).toHaveLength(1)
	})

	it('holds Execute back with the busy reason while another widget writes the same pin', async () => {
		render(InWidgetsProvider, {
			props: {
				component: [Subject, SetPwmWidget],
				props: { partID: 'test-part', resourceName: 'test-board', pin: '7' },
			},
		})

		const [setGpioExecute, setPwmExecute] = screen.getAllByRole('button', { name: /execute/iu })
		if (setGpioExecute === undefined || setPwmExecute === undefined) {
			throw new Error('Both widgets should draw an Execute button')
		}

		await userEvent.click(setPwmExecute)

		expect(setGpioExecute).toBeDisabled()
		expect(setGpioExecute).toHaveAccessibleDescription(PIN_BUSY_REASON)
		await mutationCall('setPWM').resolve()
		await waitFor(() => {
			expect(setGpioExecute).not.toBeDisabled()
		})
	})

	it("shows the mutation error in the section's error indicator", async () => {
		await renderSubject('7')

		await userEvent.click(executeButton())
		await mutationCall('setGPIO').reject(new Error('pin is not writable'))

		expect(
			await screen.findByRole('button', { name: 'SetGPIO: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})

	it('leaves Execute usable after a failed write', async () => {
		await renderSubject('7')

		await userEvent.click(executeButton())
		await mutationCall('setGPIO').reject(new Error('pin is not writable'))
		await waitFor(() => {
			expect(executeButton()).not.toBeDisabled()
		})

		await userEvent.click(executeButton())

		expect(mutationCalls()).toHaveLength(2)
	})
})

describe('Board SetGPIO widget in a 320 px pane', () => {
	it('does not scroll horizontally with a pin typed', async () => {
		const { pane, root } = await renderSubject()
		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '11')
		await userEvent.click(executeButton())

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
