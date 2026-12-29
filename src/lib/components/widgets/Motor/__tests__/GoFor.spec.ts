import type { ComponentProps } from 'svelte'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GoFor.svelte'

let user: ReturnType<typeof userEvent.setup>
let goFor: (rpm: number, revolutions: number) => void

function renderSubject(props: Partial<ComponentProps<typeof Subject>>) {
	render(Subject, {
		goFor,
		...props,
	})
}

describe('Motor GoFor', () => {
	beforeEach(() => {
		user = userEvent.setup()
		goFor = vi.fn()
	})

	it('calls goFor with the correct rpm and revolutions values when Go for button is clicked', async () => {
		renderSubject({})

		const revolutionsInput = screen.getByRole('spinbutton', {
			name: /^revolutions/iu,
		})

		await user.clear(revolutionsInput)
		await user.type(revolutionsInput, '10')

		const rpmInput = screen.getByRole('spinbutton', { name: /^rpm/iu })
		await user.clear(rpmInput)
		await user.type(rpmInput, '100')

		const moveButton = screen.getByRole('button', { name: /^go for$/iu })
		await user.click(moveButton)

		expect(goFor).toHaveBeenCalledWith(100, 10)
	})

	it.each(['RPM', 'Revolutions'])('does not send when the %s field is empty', async (label) => {
		renderSubject({})

		await user.clear(screen.getByRole('spinbutton', { name: label }))
		await user.click(screen.getByRole('button', { name: /^go for$/iu }))

		expect(goFor).not.toHaveBeenCalled()
	})

	it.each([
		[/^rpm/iu, 'Enter a speed in RPM.'],
		[/^revolutions/iu, 'Enter the number of revolutions to turn.'],
	])('raises an alert that describes an empty %s field', async (name, message) => {
		renderSubject({})

		const emptiedInput = screen.getByRole('spinbutton', { name })
		await user.clear(emptiedInput)

		expect(screen.getByRole('alert')).toHaveTextContent(message)
		expect(emptiedInput).toHaveAccessibleDescription(expect.stringContaining(message))
	})

	it('shows no field error while both fields hold a number', () => {
		renderSubject({})

		expect(screen.queryByText('Enter a speed in RPM.')).not.toBeInTheDocument()
		expect(screen.queryByText('Enter the number of revolutions to turn.')).not.toBeInTheDocument()
	})

	it('says why Go for is held back while another motion call is in flight, on focus', () => {
		renderSubject({ isBusy: true })

		const moveButton = screen.getByRole('button', { name: /^go for$/iu })
		moveButton.focus()

		expect(moveButton).toHaveAttribute('aria-disabled', 'true')
		expect(moveButton).not.toHaveAttribute('disabled')
		expect(moveButton).toHaveAccessibleDescription('Wait for the motor move in flight to finish.')
	})

	it('sends nothing when Go for is pressed while another motion call is in flight', async () => {
		renderSubject({ isBusy: true })

		await user.click(screen.getByRole('button', { name: /^go for$/iu }))

		expect(goFor).not.toHaveBeenCalled()
	})

	it('sends a negative RPM and negative revolutions as typed', async () => {
		renderSubject({})

		const rpmInput = screen.getByRole('spinbutton', { name: /^rpm/iu })
		await user.clear(rpmInput)
		await user.type(rpmInput, '-30')
		const revolutionsInput = screen.getByRole('spinbutton', { name: /^revolutions/iu })
		await user.clear(revolutionsInput)
		await user.type(revolutionsInput, '-2')
		await user.click(screen.getByRole('button', { name: /^go for$/iu }))

		expect(goFor).toHaveBeenCalledExactlyOnceWith(-30, -2)
	})

	it('sends the untouched defaults of 10 RPM and 1 revolution', async () => {
		renderSubject({})

		await user.click(screen.getByRole('button', { name: /^go for$/iu }))

		expect(goFor).toHaveBeenCalledExactlyOnceWith(10, 1)
	})

	it('says what to enter while a field is empty, on focus', async () => {
		renderSubject({})

		await user.clear(screen.getByRole('spinbutton', { name: /^rpm/iu }))
		const moveButton = screen.getByRole('button', { name: /^go for$/iu })
		moveButton.focus()

		expect(moveButton).toHaveAccessibleDescription(
			'Enter an RPM and the number of revolutions to turn.'
		)
	})
})
