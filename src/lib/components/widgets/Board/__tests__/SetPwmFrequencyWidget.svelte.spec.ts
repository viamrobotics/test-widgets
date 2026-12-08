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
import { PWM_ROW_PX } from '../pwm-breakpoints'
import SetGpioWidget from '../SetGpioWidget.svelte'
import Subject from '../SetPwmFrequencyWidget.svelte'
import { enterFrequency } from './fixtures/frequency-entry'
import { frequencyField } from './fixtures/pin-fields'
import { expectPinBeside, expectPwmRowMargin, PWM_ROW_CASES } from './fixtures/pwm-row'

const VALUE_HINT = 'Enter a whole number of hertz to execute.'

function renderSubject(pin?: string) {
	return renderInPane<BoardPinWidgetExtraProps>(Subject, {
		props: pin === undefined ? {} : { pin },
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Board SetPWMFrequency widget', () => {
	it.each(['', ' '])('holds Execute back with the reason while the pin is %j', async (typed) => {
		await renderSubject()

		await fireEvent.input(screen.getByRole('textbox', { name: 'Pin' }), {
			target: { value: typed },
		})

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(executeButton()).not.toHaveAttribute('aria-busy')
		expect(executeButton()).toHaveAccessibleDescription(missingPinReason(true))
		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '11')
		expect(executeButton()).not.toBeDisabled()
	})

	it('sends the typed pin and the frequency in hertz', async () => {
		await renderSubject()

		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '11')
		await enterFrequency('1000')
		await userEvent.click(executeButton())

		expect(mutationCall('setPWMFrequency').args).toEqual(['11', 1000])
	})

	it('shows the Frequency unit as a suffix', async () => {
		await renderSubject()

		expect(frequencyField()).toHaveAccessibleDescription(expect.stringContaining('Hz'))
	})

	it.each(['1.5', '-1', ''])('holds Execute back for the frequency %j', async (typed) => {
		await renderSubject('11')

		await enterFrequency(typed)

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(frequencyField()).toHaveAttribute('aria-invalid', 'true')
		expect(frequencyField()).toHaveAccessibleDescription(expect.stringContaining(VALUE_HINT))
		expect(executeButton()).toHaveAccessibleDescription(VALUE_HINT)
	})

	it('trims the pin before sending it', async () => {
		await renderSubject()

		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), ' 11 ')
		await userEvent.click(executeButton())

		expect(mutationCall('setPWMFrequency').args).toEqual(['11', 0])
	})

	it('draws no Pin field, sends the passed pin and shows no hint', async () => {
		await renderSubject('7')

		expect(screen.queryByRole('textbox', { name: 'Pin' })).not.toBeInTheDocument()
		expect(screen.queryByText(missingPinReason(false))).not.toBeInTheDocument()
		await userEvent.click(executeButton())

		expect(mutationCall('setPWMFrequency').args).toEqual(['7', 0])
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
				component: [Subject, SetGpioWidget],
				props: { partID: 'test-part', resourceName: 'test-board', pin: '7' },
			},
		})

		const [setFrequencyExecute, setGpioExecute] = screen.getAllByRole('button', {
			name: /execute/iu,
		})

		if (setFrequencyExecute === undefined || setGpioExecute === undefined) {
			throw new Error('Both widgets should draw an Execute button')
		}

		await userEvent.click(setGpioExecute)

		expect(setFrequencyExecute).toBeDisabled()
		expect(setFrequencyExecute).toHaveAccessibleDescription(PIN_BUSY_REASON)
		await mutationCall('setGPIO').resolve()
		await waitFor(() => {
			expect(setFrequencyExecute).not.toBeDisabled()
		})
	})

	it("shows the mutation error in the section's error indicator", async () => {
		await renderSubject('7')

		await userEvent.click(executeButton())
		await mutationCall('setPWMFrequency').reject(new Error('board refused'))
		await fireEvent.focusIn(
			await screen.findByRole('button', { name: 'SetPWMFrequency: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/board refused/iu)).toBeInTheDocument()
	})

	it('leaves Execute usable after a failed write', async () => {
		await renderSubject('7')

		await userEvent.click(executeButton())
		await mutationCall('setPWMFrequency').reject(new Error('board refused'))
		await waitFor(() => {
			expect(executeButton()).not.toBeDisabled()
		})

		await userEvent.click(executeButton())

		expect(mutationCalls()).toHaveLength(2)
	})
})

describe('Board SetPWMFrequency widget in a 320 px pane', () => {
	it('does not scroll horizontally with the frequency hint shown', async () => {
		const { pane, root } = await renderSubject()
		await enterFrequency('1.5')
		await screen.findByText(VALUE_HINT)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})

describe('Board SetPWMFrequency widget around its row width', () => {
	it.each(PWM_ROW_CASES)(
		'puts Pin beside the value field only $side the row width',
		async ({ width, onOneLine }) => {
			await renderInPane<BoardPinWidgetExtraProps>(Subject, { width })

			expectPinBeside(frequencyField(), onOneLine)
		}
	)

	it('fits Pin and the value field in the row width with the margin floor to spare', async () => {
		await renderInPane<BoardPinWidgetExtraProps>(Subject, { width: PWM_ROW_PX })

		expectPwmRowMargin(frequencyField())
	})
})
