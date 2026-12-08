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
import Subject from '../SetPwmWidget.svelte'
import { dutyCycleField } from './fixtures/pin-fields'
import { expectPinBeside, expectPwmRowMargin, PWM_ROW_CASES } from './fixtures/pwm-row'

const VALUE_HINT = 'Enter a duty cycle from 0 to 100 to execute.'

function renderSubject(pin?: string) {
	return renderInPane<BoardPinWidgetExtraProps>(Subject, {
		props: pin === undefined ? {} : { pin },
	})
}

async function enterDutyCycle(text: string) {
	await userEvent.clear(dutyCycleField())
	if (text !== '') await userEvent.type(dutyCycleField(), text)
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Board SetPWM widget', () => {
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

	it('sends the typed pin and the duty cycle as a 0 to 1 fraction', async () => {
		await renderSubject()

		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '11')
		await enterDutyCycle('25')
		await userEvent.click(executeButton())

		expect(mutationCall('setPWM').args).toEqual(['11', 0.25])
	})

	it.each([
		{ typed: '0', fraction: 0 },
		{ typed: '100', fraction: 1 },
	])('accepts the boundary $typed and sends $fraction', async ({ typed, fraction }) => {
		await renderSubject('11')

		await enterDutyCycle(typed)
		await userEvent.click(executeButton())

		expect(mutationCall('setPWM').args).toEqual(['11', fraction])
	})

	it('sends a non-round percent such as 33.3 as a fraction of 0.333', async () => {
		await renderSubject('11')

		await enterDutyCycle('33.3')
		await userEvent.click(executeButton())

		expect(mutationCall('setPWM').args[1]).toBeCloseTo(0.333, 10)
	})

	it('shows the Duty cycle unit as a suffix', async () => {
		await renderSubject()

		expect(dutyCycleField()).toHaveAccessibleDescription(expect.stringContaining('%'))
	})

	it.each(['-1', '101', ''])('holds Execute back for the duty cycle %j', async (typed) => {
		await renderSubject('11')

		await enterDutyCycle(typed)

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(dutyCycleField()).toHaveAttribute('aria-invalid', 'true')
		expect(dutyCycleField()).toHaveAccessibleDescription(expect.stringContaining(VALUE_HINT))
		expect(executeButton()).toHaveAccessibleDescription(VALUE_HINT)
	})

	it('trims the pin before sending it', async () => {
		await renderSubject()

		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), ' 11 ')
		await userEvent.click(executeButton())

		expect(mutationCall('setPWM').args).toEqual(['11', 0.5])
	})

	it('draws no Pin field, sends the passed pin and shows no hint', async () => {
		await renderSubject('7')

		expect(screen.queryByRole('textbox', { name: 'Pin' })).not.toBeInTheDocument()
		expect(screen.queryByText(missingPinReason(false))).not.toBeInTheDocument()
		await userEvent.click(executeButton())

		expect(mutationCall('setPWM').args).toEqual(['7', 0.5])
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

		const [setPwmExecute, setGpioExecute] = screen.getAllByRole('button', { name: /execute/iu })
		if (setPwmExecute === undefined || setGpioExecute === undefined) {
			throw new Error('Both widgets should draw an Execute button')
		}

		await userEvent.click(setGpioExecute)

		expect(setPwmExecute).toBeDisabled()
		expect(setPwmExecute).toHaveAccessibleDescription(PIN_BUSY_REASON)
		await mutationCall('setGPIO').resolve()
		await waitFor(() => {
			expect(setPwmExecute).not.toBeDisabled()
		})
	})

	it("shows the mutation error in the section's error indicator", async () => {
		await renderSubject('7')

		await userEvent.click(executeButton())
		await mutationCall('setPWM').reject(new Error('board refused'))
		await fireEvent.focusIn(
			await screen.findByRole('button', { name: 'SetPWM: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/board refused/iu)).toBeInTheDocument()
	})
})

describe('Board SetPWM widget in a 320 px pane', () => {
	it('does not scroll horizontally with the duty cycle hint shown', async () => {
		const { pane, root } = await renderSubject()
		await enterDutyCycle('150')
		await screen.findByText(VALUE_HINT)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})

describe('Board SetPWM widget around its row width', () => {
	it.each(PWM_ROW_CASES)(
		'puts Pin beside the value field only $side the row width',
		async ({ width, onOneLine }) => {
			await renderInPane<BoardPinWidgetExtraProps>(Subject, { width })

			expectPinBeside(dutyCycleField(), onOneLine)
		}
	)

	it('fits Pin and the value field in the row width with the margin floor to spare', async () => {
		await renderInPane<BoardPinWidgetExtraProps>(Subject, { width: PWM_ROW_PX })

		expectPwmRowMargin(dutyCycleField())
	})
})
