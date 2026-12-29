import type { ComponentProps } from 'svelte'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GoTo.svelte'

let user: ReturnType<typeof userEvent.setup>
let goTo: (rpm: number, pos: number) => void

function renderSubject(props: Partial<ComponentProps<typeof Subject>>) {
	render(Subject, {
		goTo,
		...props,
	})
}

describe('Motor GoTo', () => {
	beforeEach(() => {
		user = userEvent.setup()
		goTo = vi.fn()
	})

	it('calls goTo with the correct rpm and pos values when Go to button is clicked', async () => {
		renderSubject({})

		const revolutionsInput = screen.getByRole('spinbutton', {
			name: /^target position/iu,
		})

		await user.clear(revolutionsInput)
		await user.type(revolutionsInput, '-10')

		const rpmInput = screen.getByRole('spinbutton', { name: /^rpm/iu })
		await user.clear(rpmInput)
		await user.type(rpmInput, '1001')

		const moveButton = screen.getByRole('button', { name: /^go to$/iu })
		await user.click(moveButton)

		expect(goTo).toHaveBeenCalledWith(1001, -10)
	})

	it('steps the target position by a fraction of a revolution', async () => {
		renderSubject({})

		const targetInput = screen.getByRole('spinbutton', { name: /^target position/iu })
		await user.click(targetInput)
		await user.keyboard('{ArrowUp}')

		expect(targetInput).toHaveValue(0.6)
	})

	it('does not send when the target position is empty', async () => {
		renderSubject({})

		await user.clear(screen.getByRole('spinbutton', { name: /^target position/iu }))
		await user.click(screen.getByRole('button', { name: /^go to$/iu }))

		expect(goTo).not.toHaveBeenCalled()
	})

	it.each([
		[/^rpm/iu, 'Enter a speed in RPM.'],
		[/^target position/iu, 'Enter the target position in revolutions.'],
	])('raises an alert that describes an empty %s field', async (name, message) => {
		renderSubject({})

		const emptiedInput = screen.getByRole('spinbutton', { name })
		await user.clear(emptiedInput)

		expect(screen.getByRole('alert')).toHaveTextContent(message)
		expect(emptiedInput).toHaveAccessibleDescription(expect.stringContaining(message))
	})

	it('says why Go to is held back while another motion call is in flight, on focus', () => {
		renderSubject({ isBusy: true })

		const moveButton = screen.getByRole('button', { name: /^go to$/iu })
		moveButton.focus()

		expect(moveButton).toHaveAttribute('aria-disabled', 'true')
		expect(moveButton).not.toHaveAttribute('disabled')
		expect(moveButton).toHaveAccessibleDescription('Wait for the motor move in flight to finish.')
	})

	it('sends nothing when Go to is pressed while another motion call is in flight', async () => {
		renderSubject({ isBusy: true })

		await user.click(screen.getByRole('button', { name: /^go to$/iu }))

		expect(goTo).not.toHaveBeenCalled()
	})

	it('does not send when the RPM is empty', async () => {
		renderSubject({})

		await user.clear(screen.getByRole('spinbutton', { name: /^rpm/iu }))
		await user.click(screen.getByRole('button', { name: /^go to$/iu }))

		expect(goTo).not.toHaveBeenCalled()
	})

	it('sends the untouched defaults of 10 RPM and a target of 0.5', async () => {
		renderSubject({})

		await user.click(screen.getByRole('button', { name: /^go to$/iu }))

		expect(goTo).toHaveBeenCalledExactlyOnceWith(10, 0.5)
	})

	it('says what to enter while a field is empty, on focus', async () => {
		renderSubject({})

		await user.clear(screen.getByRole('spinbutton', { name: /^target position/iu }))
		const moveButton = screen.getByRole('button', { name: /^go to$/iu })
		moveButton.focus()

		expect(moveButton).toHaveAccessibleDescription('Enter an RPM and a target position.')
	})
})
