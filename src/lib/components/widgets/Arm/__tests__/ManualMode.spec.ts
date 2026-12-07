import type { ComponentProps } from 'svelte'

import { fireEvent, render, screen } from '@testing-library/svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../ManualMode.svelte'
import { enableAfterField, enabledForField } from './fixtures/manual-mode-field-locators'

const MAX_SECONDS = 3600

const BUSY_REASON = 'Wait for the manual mode change in flight to finish.'

function renderSubject(props: Partial<ComponentProps<typeof Subject>> = {}) {
	return render(Subject, {
		isManualMode: false,
		isPending: false,
		setManualMode: vi.fn(),
		...props,
	})
}

function fieldInput(field: string) {
	return screen.getByRole('spinbutton', { name: field })
}

describe('Arm manual mode', () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	describe('counting down to enter', () => {
		it('labels Enter with the seconds remaining and holds it back', async () => {
			renderSubject()

			await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))

			expect(screen.getByRole('button', { name: 'Enabling in 5s' })).toHaveAttribute(
				'aria-disabled',
				'true'
			)
		})

		it('names why Enter is held back while counting', async () => {
			renderSubject()

			await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))

			expect(screen.getByRole('button', { name: 'Enabling in 5s' })).toHaveAccessibleDescription(
				'Manual mode is about to start. Press Exit to cancel.'
			)
		})

		it('sends nothing before the countdown ends', async () => {
			const setManualMode = vi.fn()
			renderSubject({ setManualMode })

			await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))
			await vi.advanceTimersByTimeAsync(4999)

			expect(setManualMode).not.toHaveBeenCalled()
		})

		it('calls setManualMode(true, 90) at 0', async () => {
			const setManualMode = vi.fn()
			renderSubject({ setManualMode })

			await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))
			await vi.advanceTimersByTimeAsync(5000)

			expect(setManualMode).toHaveBeenCalledExactlyOnceWith(true, 90)
		})

		it('lets Enter be pressed again once the countdown ends', async () => {
			renderSubject()

			await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))
			await vi.advanceTimersByTimeAsync(5000)

			expect(screen.getByRole('button', { name: 'Enter' })).not.toHaveAttribute('aria-disabled')
		})

		it('announces Entering manual mode while counting', async () => {
			renderSubject()

			await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))

			expect(screen.getByRole('status')).toHaveTextContent('Entering manual mode')
		})

		it('does nothing when Enter is pressed again while counting', async () => {
			const setManualMode = vi.fn()
			renderSubject({ setManualMode })

			await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))
			await vi.advanceTimersByTimeAsync(3000)
			await fireEvent.click(screen.getByRole('button', { name: /Enabling in/u }))
			await vi.advanceTimersByTimeAsync(2000)

			expect(setManualMode).toHaveBeenCalledExactlyOnceWith(true, 90)
		})

		it('sends the Enable for value read at 0, not at the press', async () => {
			const setManualMode = vi.fn()
			renderSubject({ setManualMode })
			const enabledForInput = enabledForField()

			await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))
			await fireEvent.input(enabledForInput, { target: { value: '30' } })
			await vi.advanceTimersByTimeAsync(5000)

			expect(setManualMode).toHaveBeenCalledExactlyOnceWith(true, 30)
		})

		it('still calls setManualMode at 0 when manual mode turns on while counting', async () => {
			const setManualMode = vi.fn()
			const { rerender } = renderSubject({ setManualMode })

			await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))
			await rerender({ isManualMode: true })
			await vi.advanceTimersByTimeAsync(5000)

			expect(setManualMode).toHaveBeenCalledExactlyOnceWith(true, 90)
		})

		it('starts the countdown at the top of the range for an Enable after typed above it', async () => {
			renderSubject()
			const enableAfterInput = enableAfterField()

			await fireEvent.input(enableAfterInput, { target: { value: '9999' } })
			await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))

			expect(screen.getByRole('button', { name: 'Enabling in 3600s' })).toBeInTheDocument()
		})
	})

	it('enters at once when Enable after is emptied', async () => {
		const setManualMode = vi.fn()
		renderSubject({ setManualMode })
		const enableAfterInput = enableAfterField()

		await fireEvent.input(enableAfterInput, { target: { value: '' } })
		await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))

		expect(setManualMode).toHaveBeenCalledExactlyOnceWith(true, 90)
	})

	it('sends 0, no time limit, when Enable for is emptied', async () => {
		const setManualMode = vi.fn()
		renderSubject({ setManualMode })
		const enabledForInput = enabledForField()
		const enableAfterInput = enableAfterField()

		await fireEvent.input(enabledForInput, { target: { value: '' } })
		await fireEvent.input(enableAfterInput, { target: { value: '0' } })
		await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))

		expect(setManualMode).toHaveBeenCalledExactlyOnceWith(true, 0)
	})

	it('enters immediately when enable-after is 0', async () => {
		const setManualMode = vi.fn()
		renderSubject({ setManualMode })

		const enableAfterInput = enableAfterField()
		await fireEvent.input(enableAfterInput, { target: { value: '0' } })
		await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))

		expect(setManualMode).toHaveBeenCalledWith(true, 90)
	})

	it('sends the edited enabled-for duration', async () => {
		const setManualMode = vi.fn()
		renderSubject({ setManualMode })

		const enabledForInput = enabledForField()
		const enableAfterInput = enableAfterField()
		await fireEvent.input(enabledForInput, { target: { value: '30' } })
		await fireEvent.input(enableAfterInput, { target: { value: '0' } })
		await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))

		expect(setManualMode).toHaveBeenCalledWith(true, 30)
	})

	it('cancels a pending countdown without entering manual mode', async () => {
		const setManualMode = vi.fn()
		renderSubject({ setManualMode })

		await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))
		await vi.advanceTimersByTimeAsync(2500)
		await fireEvent.click(screen.getByRole('button', { name: 'Exit' }))
		await vi.advanceTimersByTimeAsync(60_000)

		expect(setManualMode).not.toHaveBeenCalled()
	})

	it('exits manual mode when active', async () => {
		const setManualMode = vi.fn()
		renderSubject({ isManualMode: true, setManualMode })

		await fireEvent.click(screen.getByRole('button', { name: 'Exit' }))

		expect(setManualMode).toHaveBeenCalledWith(false, 0)
	})

	it('sends nothing on exit when inactive with no countdown pending', async () => {
		const setManualMode = vi.fn()
		renderSubject({ setManualMode })

		await fireEvent.click(screen.getByRole('button', { name: 'Exit' }))

		expect(setManualMode).not.toHaveBeenCalled()
	})

	describe('while a set is pending', () => {
		it.each(['Enter', 'Exit'])('holds back %s, and names why', (name) => {
			renderSubject({ isPending: true })

			const button = screen.getByRole('button', { name })

			expect(button).toHaveAttribute('aria-disabled', 'true')
			expect(button).not.toHaveAttribute('disabled')
			expect(button).toHaveAccessibleDescription(BUSY_REASON)
		})

		it('sends nothing when a held-back button is pressed', async () => {
			const setManualMode = vi.fn()
			renderSubject({ isPending: true, isManualMode: true, setManualMode })

			await fireEvent.click(screen.getByRole('button', { name: 'Exit' }))
			await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))

			expect(setManualMode).not.toHaveBeenCalled()
		})

		it.each([
			{ action: 'Enter', isManualMode: false, advance: 5000, expected: 'Entering manual mode' },
			{ action: 'Exit', isManualMode: true, advance: 0, expected: 'Exiting manual mode' },
		])(
			'announces $expected after $action is pressed',
			async ({ action, isManualMode, advance, expected }) => {
				const { rerender } = renderSubject({ isManualMode })

				await fireEvent.click(screen.getByRole('button', { name: action }))
				await vi.advanceTimersByTimeAsync(advance)
				await rerender({ isPending: true })

				expect(screen.getByRole('status')).toHaveTextContent(expected)
			}
		)
	})

	it('holds Enter back once manual mode is on, and names why', () => {
		renderSubject({ isManualMode: true })

		expect(screen.getByRole('button', { name: 'Enter' })).toHaveAccessibleDescription(
			'Manual mode is already on. Press Exit to leave it.'
		)
	})

	it.each([
		{ isManualMode: true, badge: 'Manual mode' },
		{ isManualMode: false, badge: 'Disabled' },
	])('shows the $badge status when isManualMode is $isManualMode', ({ isManualMode, badge }) => {
		renderSubject({ isManualMode })

		expect(screen.getByText(badge)).toBeInTheDocument()
	})

	describe.each([
		{ field: 'Enable for, seconds', hint: 'Enable for: Enter 0 to 3600 seconds.' },
		{ field: 'Enable after, seconds', hint: 'Enable after: Enter 0 to 3600 seconds.' },
	])('the $field field', ({ field, hint }) => {
		it('has a 0 to 3600 range', () => {
			renderSubject({})

			expect(fieldInput(field)).toHaveAttribute('min', '0')
			expect(fieldInput(field)).toHaveAttribute('max', '3600')
		})

		it('shows an error and a hint while a value above the range is typed', async () => {
			renderSubject({})

			await fireEvent.input(fieldInput(field), { target: { value: '9999' } })

			expect(fieldInput(field)).toHaveAttribute('aria-invalid', 'true')
			expect(screen.getByText(hint)).toBeVisible()
			expect(fieldInput(field)).toHaveAccessibleDescription(expect.stringContaining(hint))
		})

		it('shows the same error for a negative value', async () => {
			renderSubject({})

			await fireEvent.input(fieldInput(field), { target: { value: '-5' } })

			expect(fieldInput(field)).toHaveAttribute('aria-invalid', 'true')
			expect(screen.getByText(hint)).toBeVisible()
		})

		it('reads 3600 and clears the error on blur after a value above the range', async () => {
			renderSubject({})

			fieldInput(field).focus()
			await fireEvent.input(fieldInput(field), { target: { value: '9999' } })
			await fireEvent.blur(fieldInput(field))

			expect(fieldInput(field)).toHaveValue(MAX_SECONDS)
			expect(fieldInput(field)).not.toHaveAttribute('aria-invalid')
			expect(screen.queryByText(hint)).not.toBeInTheDocument()
		})

		it('shows no error for a value inside the range', async () => {
			renderSubject({})

			await fireEvent.input(fieldInput(field), { target: { value: '30' } })

			expect(fieldInput(field)).not.toHaveAttribute('aria-invalid')
			expect(screen.queryByText(hint)).not.toBeInTheDocument()
		})
	})

	it('sends the clamped duration when Enable for is typed above its range', async () => {
		const setManualMode = vi.fn()
		renderSubject({ setManualMode })

		const enabledForInput = enabledForField()
		const enableAfterInput = enableAfterField()
		await fireEvent.input(enabledForInput, { target: { value: '9999' } })
		await fireEvent.input(enableAfterInput, { target: { value: '0' } })
		await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))

		expect(setManualMode).toHaveBeenCalledWith(true, 3600)
	})

	it('sends 0 when Enable for is typed below zero', async () => {
		const setManualMode = vi.fn()
		renderSubject({ setManualMode })

		const enabledForInput = enabledForField()
		const enableAfterInput = enableAfterField()
		await fireEvent.input(enabledForInput, { target: { value: '-5' } })
		await fireEvent.input(enableAfterInput, { target: { value: '0' } })
		await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))

		expect(setManualMode).toHaveBeenCalledWith(true, 0)
	})

	it('describes Enable for with the visible note that 0 means no time limit', () => {
		renderSubject({})

		expect(
			screen.getByRole('spinbutton', { name: 'Enable for, seconds' })
		).toHaveAccessibleDescription(expect.stringContaining('Enable for 0 s means no time limit.'))
	})
})
