import type { ComponentProps } from 'svelte'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../SetRpm.svelte'

describe('Motor SetRPM', () => {
	let user: ReturnType<typeof userEvent.setup>
	let setRPM: (rpm: number) => void

	beforeEach(() => {
		user = userEvent.setup()
		setRPM = vi.fn()
	})

	const renderSubject = (props: Partial<ComponentProps<typeof Subject>>) =>
		render(Subject, {
			setRPM,
			...props,
		})

	it('labels the field RPM', () => {
		renderSubject({})

		expect(screen.getByRole('spinbutton')).toHaveAccessibleName('RPM')
	})

	it('calls setRPM when Set RPM is clicked', async () => {
		renderSubject({})

		const numericInput = screen.getByRole('spinbutton')
		await user.clear(numericInput)
		await user.type(numericInput, '120')

		const moveButton = screen.getByRole('button', { name: /^set rpm$/iu })
		await user.click(moveButton)

		expect(setRPM).toHaveBeenCalledWith(120)
	})

	it('sends the untouched default of 20 RPM', async () => {
		renderSubject({})

		await user.click(screen.getByRole('button', { name: /^set rpm$/iu }))

		expect(setRPM).toHaveBeenCalledExactlyOnceWith(20)
	})

	it('sends a negative RPM as typed', async () => {
		renderSubject({})

		const numericInput = screen.getByRole('spinbutton')
		await user.clear(numericInput)
		await user.type(numericInput, '-45')
		await user.click(screen.getByRole('button', { name: /^set rpm$/iu }))

		expect(setRPM).toHaveBeenCalledExactlyOnceWith(-45)
	})

	it('does not send an empty RPM', async () => {
		renderSubject({})

		const numericInput = screen.getByRole('spinbutton')
		await user.clear(numericInput)
		await user.click(screen.getByRole('button', { name: /^set rpm$/iu }))

		expect(numericInput).toHaveAttribute('aria-invalid', 'true')
		expect(setRPM).not.toHaveBeenCalled()
	})

	it('explains an empty RPM in a visible error under the field', async () => {
		renderSubject({})

		const numericInput = screen.getByRole('spinbutton')
		await user.clear(numericInput)

		expect(screen.getByText('Enter a speed in RPM.')).toBeVisible()
		expect(numericInput).toHaveAccessibleDescription(
			expect.stringContaining('Enter a speed in RPM.')
		)
	})

	it('says what to enter in the held-back button description, without a second copy of the error', async () => {
		renderSubject({})

		await user.clear(screen.getByRole('spinbutton'))
		const moveButton = screen.getByRole('button', { name: /^set rpm$/iu })
		moveButton.focus()

		expect(moveButton).toHaveAttribute('aria-disabled', 'true')
		expect(moveButton).not.toHaveAttribute('disabled')
		expect(moveButton).toHaveAccessibleDescription('Enter a speed in RPM.')
		expect(screen.getAllByText('Enter a speed in RPM.')).toHaveLength(1)
	})

	it('says why Set RPM is held back while another motion call is in flight, on focus', async () => {
		renderSubject({ isBusy: true })

		const moveButton = screen.getByRole('button', { name: /^set rpm$/iu })
		moveButton.focus()

		expect(moveButton).toHaveAttribute('aria-disabled', 'true')
		expect(moveButton).not.toHaveAttribute('disabled')
		expect(moveButton).toHaveAccessibleDescription('Wait for the motor move in flight to finish.')

		await user.click(moveButton)

		expect(setRPM).not.toHaveBeenCalled()
	})
})
