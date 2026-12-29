import type { ComponentProps } from 'svelte'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../MoveStraight.svelte'

let user: ReturnType<typeof userEvent.setup>
let moveStraight: (distanceMm: number, mmPerSec: number) => void

function renderSubject(props: Partial<ComponentProps<typeof Subject>>) {
	render(Subject, {
		moveStraight,
		...props,
	})
}

describe('Base MoveStraight', () => {
	beforeEach(() => {
		user = userEvent.setup()
		moveStraight = vi.fn()
	})

	it('calls moveStraight with the correct default values', async () => {
		renderSubject({})

		const executeButton = screen.getByRole('button', { name: /execute/iu })
		await user.click(executeButton)

		expect(moveStraight).toHaveBeenCalledWith(200, 100)
	})

	it('calls moveStraight with the correct distanceMm and mmPerSec values when Execute button is clicked', async () => {
		renderSubject({})

		const distanceInput = screen.getByRole('spinbutton', {
			name: /^distance/iu,
		})

		await user.clear(distanceInput)
		await user.type(distanceInput, '151')

		const speedInput = screen.getByRole('spinbutton', { name: /^speed/iu })
		await user.clear(speedInput)
		await user.type(speedInput, '-10')

		const executeButton = screen.getByRole('button', { name: /execute/iu })
		await user.click(executeButton)

		expect(moveStraight).toHaveBeenCalledWith(151, -10)
	})

	it('holds Execute back while another call moves the base, and says why', async () => {
		renderSubject({ isBusy: true })
		const executeButton = screen.getByRole('button', { name: /execute/iu })

		await user.click(executeButton)

		expect(executeButton).toHaveAttribute('aria-disabled', 'true')
		expect(executeButton).toHaveAccessibleDescription(
			'Wait for the base to finish its current move.'
		)

		expect(moveStraight).not.toHaveBeenCalled()
	})

	it.each([
		{ name: 'Distance', field: /^distance/iu, message: 'Enter a distance.' },
		{ name: 'Speed', field: /^speed/iu, message: 'Enter a speed.' },
	])('says what to enter while $name is empty', async ({ field, message }) => {
		renderSubject({})
		const input = screen.getByRole('spinbutton', { name: field })
		expect(screen.queryByRole('alert')).not.toBeInTheDocument()

		await user.clear(input)

		expect(screen.getByRole('alert')).toHaveTextContent(message)
		expect(input).toHaveAccessibleDescription(expect.stringContaining(message))

		await user.type(input, '5')

		expect(screen.queryByRole('alert')).not.toBeInTheDocument()
	})

	it('holds Execute back while a field is empty, and says why', async () => {
		renderSubject({})
		await user.clear(screen.getByRole('spinbutton', { name: /^distance/iu }))
		const executeButton = screen.getByRole('button', { name: /execute/iu })

		await user.click(executeButton)

		expect(executeButton).toHaveAttribute('aria-disabled', 'true')
		expect(executeButton).toHaveAccessibleDescription('Enter a distance and a speed.')
		expect(moveStraight).not.toHaveBeenCalled()
	})

	it('holds Execute back while Speed is empty, and says why', async () => {
		renderSubject({})
		await user.clear(screen.getByRole('spinbutton', { name: /^speed/iu }))
		const executeButton = screen.getByRole('button', { name: /execute/iu })

		await user.click(executeButton)

		expect(executeButton).toHaveAttribute('aria-disabled', 'true')
		expect(executeButton).toHaveAccessibleDescription('Enter a distance and a speed.')
		expect(moveStraight).not.toHaveBeenCalled()
	})

	it('holds Execute back while both fields are empty', async () => {
		renderSubject({})
		await user.clear(screen.getByRole('spinbutton', { name: /^distance/iu }))
		await user.clear(screen.getByRole('spinbutton', { name: /^speed/iu }))
		const executeButton = screen.getByRole('button', { name: /execute/iu })

		await user.click(executeButton)

		expect(executeButton).toHaveAttribute('aria-disabled', 'true')
		expect(moveStraight).not.toHaveBeenCalled()
	})

	it('holds Execute back while a field holds a value that is not a number', async () => {
		renderSubject({})
		const distanceInput = screen.getByRole('spinbutton', { name: /^distance/iu })
		await user.clear(distanceInput)
		await user.type(distanceInput, '-')
		const executeButton = screen.getByRole('button', { name: /execute/iu })

		await user.click(executeButton)

		expect(executeButton).toHaveAttribute('aria-disabled', 'true')
		expect(moveStraight).not.toHaveBeenCalled()
	})
})
