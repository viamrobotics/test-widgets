import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { ArmClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { isWholeOnRowOf } from '#lib/components/__tests__/fixtures/is-whole-on-row-of.js'
import { statusText } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../SetManualModeWidget.svelte'
import { stageManualModeSupport } from './fixtures/stage-manual-mode-support'

const NEGATIVE_HINT = 'Enter a duration of 0 seconds or more.'

const UNSUPPORTED_REASON = 'This arm does not support manual mode.'

const LOADING_REASON = 'Wait for the arm properties to load.'

const BUSY_REASON = 'Wait for the manual mode change in flight to finish.'

function renderSubject() {
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-arm' } },
	})
}

function setButton() {
	return screen.getByRole('button', { name: 'Set manual mode' })
}

function enabledForField() {
	return screen.getByRole('spinbutton', { name: 'Enabled for' })
}

function stageFailedProperties() {
	stageQuery(ArmClient, 'getProperties', { error: new Error('properties unreachable') })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Arm SetManualModeWidget', () => {
	it('sends the held values only when Set manual mode is pressed', async () => {
		stageManualModeSupport(true)
		renderSubject()

		expect(mutationCalls()).toHaveLength(0)

		await fireEvent.click(setButton())

		expect(mutationCalls()).toHaveLength(1)
		expect(mutationCall('setManualMode').args).toEqual([true, 90])
	})

	it('writes "Set manual mode failed" to the status line when setManualMode rejects', async () => {
		stageManualModeSupport(true)
		renderSubject()
		await fireEvent.click(setButton())

		await mutationCall('setManualMode').reject(new Error('arm refused manual mode'))
		await tick()

		expect(statusText()).toBe('Set manual mode failed')
		expect(screen.getByTestId('status-line')).toHaveClass('text-danger-dark')

		await fireEvent.click(setButton())

		expect(screen.getByTestId('status-line')).not.toHaveClass('text-danger-dark')
	})

	it('reads getProperties once', () => {
		stageManualModeSupport(true)

		renderSubject()

		expect(queryRequest('getProperties').options.refetchInterval).toBe(false)
	})

	describe('with a negative duration typed', () => {
		it('shows the field error and describes the field with it', async () => {
			stageManualModeSupport(true)
			renderSubject()

			await fireEvent.input(enabledForField(), { target: { value: '-5' } })

			expect(screen.getByRole('alert')).toHaveTextContent(NEGATIVE_HINT)
			expect(enabledForField()).toHaveAccessibleDescription(expect.stringContaining(NEGATIVE_HINT))
		})

		it('holds back Set manual mode and names the field message as the reason', async () => {
			stageManualModeSupport(true)
			renderSubject()

			await fireEvent.input(enabledForField(), { target: { value: '-5' } })

			expect(setButton()).toHaveAttribute('aria-disabled', 'true')
			expect(setButton()).toHaveAccessibleDescription(NEGATIVE_HINT)
		})

		it('sends nothing when Set manual mode is pressed', async () => {
			stageManualModeSupport(true)
			renderSubject()
			await fireEvent.input(enabledForField(), { target: { value: '-5' } })

			await fireEvent.click(setButton())

			expect(mutationCalls()).toHaveLength(0)
		})
	})

	it('sends false when manual mode is unchecked', async () => {
		stageManualModeSupport(true)
		renderSubject()

		await fireEvent.click(screen.getByRole('checkbox', { name: 'Manual mode' }))
		await fireEvent.click(setButton())

		expect(mutationCall('setManualMode').args).toEqual([false, 90])
	})

	it('sends 0 when Enabled for is emptied', async () => {
		stageManualModeSupport(true)
		renderSubject()

		await fireEvent.input(enabledForField(), { target: { value: '' } })
		await fireEvent.click(setButton())

		expect(mutationCall('setManualMode').args).toEqual([true, 0])
	})

	it('accepts an Enabled for of 0', async () => {
		stageManualModeSupport(true)
		renderSubject()

		await fireEvent.input(enabledForField(), { target: { value: '0' } })

		expect(setButton()).not.toHaveAttribute('aria-disabled')
		expect(enabledForField()).not.toHaveAttribute('aria-invalid')
	})

	it('sends an Enabled for of 0', async () => {
		stageManualModeSupport(true)
		renderSubject()

		await fireEvent.input(enabledForField(), { target: { value: '0' } })
		await fireEvent.click(setButton())

		expect(mutationCall('setManualMode').args).toEqual([true, 0])
	})

	describe('when the arm does not support manual mode', () => {
		it('holds back Set manual mode and disables the Manual mode checkbox and Enabled for field', () => {
			stageManualModeSupport(false)

			renderSubject()

			expect(setButton()).toHaveAttribute('aria-disabled', 'true')
			expect(screen.getByRole('checkbox', { name: 'Manual mode' })).toHaveAttribute(
				'aria-disabled',
				'true'
			)
		})

		it('holds the Manual mode checkbox back without a native disabled attribute', async () => {
			stageManualModeSupport(false)

			renderSubject()

			const checkbox = screen.getByRole('checkbox', { name: 'Manual mode' })
			expect(checkbox).toHaveAttribute('aria-disabled', 'true')
			expect(checkbox).not.toHaveAttribute('disabled')
			expect(checkbox).toHaveAccessibleDescription('This arm does not support manual mode.')
			expect(checkbox).toBeChecked()

			await fireEvent.click(checkbox)

			expect(checkbox).toBeChecked()
		})

		it('holds the Enabled for field back without a native disabled attribute', () => {
			stageManualModeSupport(false)

			renderSubject()

			expect(enabledForField()).not.toHaveAttribute('disabled')
			expect(enabledForField()).toHaveAttribute('readonly')
			expect(enabledForField()).toHaveAttribute('aria-disabled', 'true')
			expect(enabledForField()).toHaveAccessibleDescription(
				expect.stringContaining(UNSUPPORTED_REASON)
			)
		})

		it('changes nothing when a value is typed or stepped in the Enabled for field', async () => {
			stageManualModeSupport(false)
			renderSubject()
			const user = userEvent.setup()

			await user.type(enabledForField(), '5')
			await user.type(enabledForField(), '{ArrowUp}')

			expect(enabledForField()).toHaveValue(90)
		})

		it('names the unsupported reason from the group and Set manual mode', () => {
			stageManualModeSupport(false)

			renderSubject()

			expect(screen.getByText(UNSUPPORTED_REASON)).toBeVisible()
			expect(screen.getByRole('group', { name: 'Manual mode' })).toHaveAccessibleDescription(
				UNSUPPORTED_REASON
			)

			expect(setButton()).toHaveAccessibleDescription(UNSUPPORTED_REASON)
		})

		it('does not use the native disabled attribute on Set manual mode', () => {
			stageManualModeSupport(false)

			renderSubject()

			expect(setButton()).not.toHaveAttribute('disabled')
		})
	})

	it('keeps Set manual mode drawn, busy, and held back under a progress bar while the properties load', () => {
		renderSubject()

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
		expect(setButton()).toBeInTheDocument()
		expect(setButton().closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
		expect(setButton()).toHaveAttribute('aria-disabled', 'true')
		expect(setButton()).toHaveAccessibleDescription(LOADING_REASON)
	})

	describe('when the properties failed to load', () => {
		it('holds back Set manual mode and names why', () => {
			stageFailedProperties()

			renderSubject()

			expect(setButton()).toHaveAttribute('aria-disabled', 'true')
			expect(setButton()).toHaveAccessibleDescription(LOADING_REASON)
		})

		it('holds the Manual mode checkbox back with the loading reason', async () => {
			stageFailedProperties()

			renderSubject()

			const checkbox = screen.getByRole('checkbox', { name: 'Manual mode' })
			expect(checkbox).toHaveAttribute('aria-disabled', 'true')
			expect(checkbox).not.toHaveAttribute('disabled')
			expect(checkbox).toHaveAccessibleDescription(LOADING_REASON)

			await fireEvent.click(checkbox)

			expect(checkbox).toBeChecked()
		})
	})

	it('draws no unsupported hint when the arm supports manual mode', () => {
		stageManualModeSupport(true)

		renderSubject()

		expect(screen.queryByText(UNSUPPORTED_REASON)).not.toBeInTheDocument()
		expect(screen.getByRole('group', { name: 'Manual mode' })).toHaveAccessibleDescription('')
	})

	it('holds back Set manual mode with the busy reason while a call is in flight', async () => {
		stageManualModeSupport(true)
		renderSubject()

		await fireEvent.click(setButton())

		expect(setButton()).toHaveAttribute('aria-disabled', 'true')
		expect(setButton()).toHaveAccessibleDescription(BUSY_REASON)
	})

	it("shows the mutation error in the section's error indicator", async () => {
		stageManualModeSupport(true)
		renderSubject()
		await fireEvent.click(setButton())

		await mutationCall('setManualMode').reject(new Error('arm refused manual mode'))
		await fireEvent.click(
			screen.getByRole('button', { name: 'SetManualMode: 1 error, show details' })
		)

		expect(screen.getByText(/arm refused manual mode/iu)).toBeInTheDocument()
	})

	it('releases Set manual mode once a failed call settles', async () => {
		stageManualModeSupport(true)
		renderSubject()
		await fireEvent.click(setButton())

		await mutationCall('setManualMode').reject(new Error('arm refused manual mode'))

		expect(setButton()).not.toHaveAttribute('aria-disabled')
	})
})

describe('Arm SetManualModeWidget in a 320 px pane', () => {
	it('does not scroll horizontally with the unsupported hint showing', async () => {
		stageManualModeSupport(false)

		const { pane, root } = await renderInPane(Subject)

		expect(screen.getByText(UNSUPPORTED_REASON)).toBeVisible()
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it('does not scroll horizontally with the duration error showing', async () => {
		stageManualModeSupport(true)

		const { pane, root } = await renderInPane(Subject)
		await fireEvent.input(enabledForField(), { target: { value: '-5' } })

		expect(screen.getByRole('alert')).toHaveTextContent(NEGATIVE_HINT)
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})

describe('Arm SetManualMode status in a 320 px pane', () => {
	it('shows a failure whole on the row of its button', async () => {
		stageManualModeSupport(true)
		await renderInPane(Subject)
		await fireEvent.click(setButton())

		await mutationCall('setManualMode').reject(new Error('refused'))

		await waitFor(() => {
			expect(screen.getByTestId('status-line').textContent.trim()).toMatch(/failed$/u)
		})

		expect(isWholeOnRowOf(screen.getByTestId('status-line'), setButton())).toBe(true)
	})
})
