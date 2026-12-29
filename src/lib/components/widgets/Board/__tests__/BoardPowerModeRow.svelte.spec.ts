import { render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { Duration, PowerMode } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { isWholeOnRowOf } from '#lib/components/__tests__/fixtures/is-whole-on-row-of.js'
import { executeButton } from '#lib/components/__tests__/fixtures/locators.js'
import { statusText } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../BoardPowerModeRow.svelte'
import SetPowerMode from '../SetPowerModeWidget.svelte'
import { durationField } from './fixtures/pin-fields'

const METHOD = 'setPowerMode'

const DURATION_REASON = 'Enter a duration of 0 seconds or more.'

const ARMED_MODE_REASON = 'Cancel the Offline deep confirmation to change the mode.'

const BUSY_REASON = 'Wait for the power mode call in flight to finish.'

function renderSubject() {
	return renderInPane(Subject, { resourceName: 'test-board' })
}

async function chooseOfflineDeep() {
	await userEvent.click(screen.getByRole('combobox', { name: 'Mode' }))
	await userEvent.click(await screen.findByRole('option', { name: 'Offline deep' }))
}

async function typeDuration(duration: string) {
	if (duration !== '') await userEvent.type(durationField(), duration)
}

async function armOfflineDeep(duration: string) {
	await chooseOfflineDeep()
	await typeDuration(duration)
	await userEvent.click(executeButton())
}

function confirmOfflineDeep() {
	return userEvent.click(screen.getByRole('button', { name: /^Confirm Offline deep/u }))
}

async function settleSend() {
	await mutationCall(METHOD).resolve()
	await waitFor(() => {
		expect(statusText(), 'status once the send settles').toBe('')
	})
}

function sentArguments() {
	return mutationCall(METHOD).args
}

function expectHeldBack(button: HTMLElement, reason: string) {
	expect(button, 'aria-disabled').toBeDisabled()
	expect(button, 'native disabled').not.toHaveAttribute('disabled')
	expect(button, 'aria-busy').not.toHaveAttribute('aria-busy', 'true')
	expect(button, 'reason').toHaveAccessibleDescription(reason)
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Board PowerMode', () => {
	it('sends nothing for a pick of Offline deep and shows the warning and Duration', async () => {
		await renderSubject()

		await chooseOfflineDeep()

		expect(mutationCalls(), 'sent calls').toEqual([])
		expect(screen.getByText('The board may stop answering until it wakes.')).toBeVisible()
		expect(durationField()).toBeVisible()
	})

	it('sends one SetPowerMode Normal on one press of Execute', async () => {
		await renderSubject()

		await userEvent.click(executeButton())

		expect(
			mutationCalls().map((call) => call.method),
			'sent methods'
		).toEqual([METHOD])

		expect(sentArguments(), 'sent arguments').toEqual([PowerMode.NORMAL])
		expect(screen.queryByRole('button', { name: /^Confirm Offline deep/u })).not.toBeInTheDocument()
	})

	it('arms Offline deep on the first press, sends nothing, and locks Mode and Duration', async () => {
		await renderSubject()

		await armOfflineDeep('30')

		expect(mutationCalls(), 'sent calls').toEqual([])
		expect(screen.getByRole('button', { name: /^Confirm Offline deep/u }), 'Confirm').toBeVisible()
		expectHeldBack(screen.getByRole('combobox', { name: 'Mode' }), ARMED_MODE_REASON)
		expect(durationField(), 'Duration').toHaveAttribute('readonly')
	})

	it('does not open the Mode select while Offline deep is armed', async () => {
		await renderSubject()
		await armOfflineDeep('30')

		await userEvent.click(screen.getByRole('combobox', { name: 'Mode' }))

		expect(screen.queryByRole('option'), 'options').not.toBeInTheDocument()
	})

	it.each([
		{ typed: '30', label: 'Confirm Offline deep for 30 s' },
		{ typed: '2.5', label: 'Confirm Offline deep for 2 s' },
		{ typed: '', label: 'Confirm Offline deep' },
	])(
		'reads "$label" on the confirm button for a duration of "$typed"',
		async ({ typed, label }) => {
			await renderSubject()

			await armOfflineDeep(typed)

			expect(screen.getByRole('button', { name: label })).toBeVisible()
		}
	)

	it('sends one SetPowerMode Offline deep with the duration on Confirm', async () => {
		await renderSubject()
		await armOfflineDeep('30')

		await confirmOfflineDeep()

		expect(
			mutationCalls().map((call) => call.method),
			'sent methods'
		).toEqual([METHOD])

		expect(sentArguments(), 'sent arguments').toEqual([
			PowerMode.OFFLINE_DEEP,
			new Duration({ seconds: 30n }),
		])

		await settleSend()
	})

	it('sends the whole seconds of a fractional duration', async () => {
		await renderSubject()
		await armOfflineDeep('2.5')

		await confirmOfflineDeep()

		expect(sentArguments()).toEqual([PowerMode.OFFLINE_DEEP, new Duration({ seconds: 2n })])
		await settleSend()
	})

	it('sends Offline deep with no duration on Confirm when the field is empty', async () => {
		await renderSubject()
		await armOfflineDeep('')

		await confirmOfflineDeep()

		expect(sentArguments()).toEqual([PowerMode.OFFLINE_DEEP])
		await settleSend()
	})

	it('clears the status once the Offline deep send settles', async () => {
		await renderSubject()
		await armOfflineDeep('30')
		await confirmOfflineDeep()

		await settleSend()
	})

	it('sends nothing on Cancel and unlocks Mode and Duration', async () => {
		await renderSubject()
		await armOfflineDeep('30')

		await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

		expect(mutationCalls(), 'sent calls').toEqual([])
		expect(screen.getByRole('combobox', { name: 'Mode' }), 'Mode').toBeEnabled()
		expect(durationField(), 'Duration').not.toHaveAttribute('readonly')
		expect(statusText(), 'status').toBe('')
	})

	it('switches back to Normal by hiding the warning and Duration, and sends on one press', async () => {
		await renderSubject()
		await chooseOfflineDeep()

		await userEvent.click(screen.getByRole('combobox', { name: 'Mode' }))
		await userEvent.click(await screen.findByRole('option', { name: 'Normal' }))
		await userEvent.click(executeButton())

		expect(
			screen.queryByText('The board may stop answering until it wakes.'),
			'warning'
		).not.toBeInTheDocument()

		expect(
			screen.queryByRole('spinbutton', { name: /duration/iu }),
			'Duration'
		).not.toBeInTheDocument()

		expect(sentArguments(), 'sent arguments').toEqual([PowerMode.NORMAL])
	})

	it('reads Sending Offline deep while the send is in flight', async () => {
		await renderSubject()
		await armOfflineDeep('30')

		await confirmOfflineDeep()

		expect(statusText()).toBe('Sending Offline deep.')
		await settleSend()
	})

	it('reads Set power mode failed when the send fails', async () => {
		await renderSubject()
		await userEvent.click(executeButton())

		await mutationCall(METHOD).reject(new Error('board unreachable'))

		await waitFor(() => {
			expect(statusText()).toBe('Set power mode failed')
		})
	})

	it('clears the failed status on the next press', async () => {
		await renderSubject()
		await userEvent.click(executeButton())
		await mutationCall(METHOD).reject(new Error('board unreachable'))
		await waitFor(() => {
			expect(statusText(), 'status after the failure').toBe('Set power mode failed')
		})

		expect(screen.getByTestId('status-line')).toHaveClass('text-danger-dark')

		await userEvent.click(executeButton())

		expect(statusText()).toBe('Sending Normal.')
		expect(screen.getByTestId('status-line')).not.toHaveClass('text-danger-dark')
	})

	it('reports a failed send to the section indicator', async () => {
		await renderSubject()
		await userEvent.click(executeButton())

		await mutationCall(METHOD).reject(new Error('board unreachable'))

		expect(
			await screen.findByRole('button', { name: 'Power mode: 1 error, show details' })
		).toBeVisible()
	})

	describe('a held-back Execute', () => {
		it('holds Execute back for a negative duration, and says why', async () => {
			await renderSubject()
			await chooseOfflineDeep()

			await typeDuration('-5')
			expect(await screen.findByRole('tooltip')).toHaveTextContent(DURATION_REASON)
			await userEvent.click(executeButton())

			expectHeldBack(executeButton(), DURATION_REASON)
			expect(mutationCalls(), 'sent calls').toEqual([])
			expect(
				screen.queryByRole('button', { name: /^Confirm Offline deep/u }),
				'armed'
			).not.toBeInTheDocument()
		})

		it('holds Execute back while SetPowerMode has a call in flight, and says why', async () => {
			render(InWidgetsProvider, {
				props: {
					component: [SetPowerMode, Subject],
					props: { partID: 'test-part', resourceName: 'test-board' },
				},
			})

			const buttons = screen.getAllByRole('button', { name: 'Execute' })
			const [widgetExecute, rowExecute] = buttons
			if (widgetExecute === undefined || rowExecute === undefined) {
				throw new Error('Both Execute buttons should render')
			}

			await userEvent.click(widgetExecute)
			await userEvent.click(rowExecute)

			expectHeldBack(rowExecute, BUSY_REASON)
			expect(
				mutationCalls().map((call) => call.method),
				'sent methods'
			).toEqual([METHOD])
		})
	})
})

describe('Board PowerMode status in a 320 px pane', () => {
	it('shows a failure whole on the row of its button', async () => {
		await renderSubject()
		await userEvent.click(executeButton())

		await mutationCall('setPowerMode').reject(new Error('refused'))

		await waitFor(() => {
			expect(screen.getByTestId('status-line').textContent.trim()).toMatch(/failed$/u)
		})

		expect(isWholeOnRowOf(screen.getByTestId('status-line'), executeButton())).toBe(true)
	})

	it('keeps the armed pair on one row with nothing cut off', async () => {
		const { root } = await renderSubject()

		await armOfflineDeep('3600')

		const cancel = screen.getByRole('button', { name: 'Cancel' }).getBoundingClientRect()
		const confirm = screen.getByRole('button', { name: /^Confirm/u }).getBoundingClientRect()
		expect(cancel.top).toBe(confirm.top)
		expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
	})
})
