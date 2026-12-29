import type { ComponentProps } from 'svelte'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { expectHeldBack } from '#lib/components/__tests__/fixtures/expect-held-back.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../Spin.svelte'

let user: ReturnType<typeof userEvent.setup>
let spin: (angleDeg: number, degsPerSec: number) => void

function renderSubject(props: Partial<ComponentProps<typeof Subject>>) {
	render(Subject, {
		spin,
		...props,
	})
}

describe('Base Spin', () => {
	beforeEach(() => {
		user = userEvent.setup()
		spin = vi.fn()
	})

	it('calls spin with the correct default values when Execute button is clicked', async () => {
		renderSubject({})

		const executeButton = screen.getByRole('button', { name: /execute/iu })
		await user.click(executeButton)

		expect(spin).toHaveBeenCalledWith(90, 45)
	})

	it('calls spin with the correct angleDeg and degsPerSec values when Execute button is clicked', async () => {
		renderSubject({})

		const angleInput = screen.getByRole('spinbutton', {
			name: /^angle/iu,
		})

		await user.clear(angleInput)
		await user.type(angleInput, '180')

		const angularVelocityInput = screen.getByRole('spinbutton', {
			name: /^angular velocity/iu,
		})

		await user.clear(angularVelocityInput)
		await user.type(angularVelocityInput, '-60')

		const executeButton = screen.getByRole('button', { name: /execute/iu })
		await user.click(executeButton)

		expect(spin).toHaveBeenCalledWith(180, -60)
	})

	it('holds Execute back while another call moves the base, and says why', async () => {
		renderSubject({ isBusy: true })
		const executeButton = screen.getByRole('button', { name: /execute/iu })

		await user.click(executeButton)

		expectHeldBack(executeButton, 'Wait for the base to finish its current move.')

		expect(spin).not.toHaveBeenCalled()
	})

	it.each([
		{ name: 'Angle', field: /^angle/iu, message: 'Enter an angle.' },
		{
			name: 'Angular velocity',
			field: /^angular velocity/iu,
			message: 'Enter an angular velocity.',
		},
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
		await user.clear(screen.getByRole('spinbutton', { name: /^angle/iu }))
		const executeButton = screen.getByRole('button', { name: /execute/iu })

		await user.click(executeButton)

		expect(executeButton).toBeDisabled()
		expect(executeButton).toHaveAccessibleDescription('Enter an angle and an angular velocity.')
		expect(spin).not.toHaveBeenCalled()
	})

	it('holds Execute back while the angular velocity is empty', async () => {
		renderSubject({})
		await user.clear(screen.getByRole('spinbutton', { name: /^angular velocity/iu }))
		const executeButton = screen.getByRole('button', { name: /execute/iu })

		await user.click(executeButton)

		expect(executeButton).toBeDisabled()
		expect(executeButton).toHaveAccessibleDescription('Enter an angle and an angular velocity.')
		expect(spin).not.toHaveBeenCalled()
	})

	it('holds Execute back while both fields are empty', async () => {
		renderSubject({})
		await user.clear(screen.getByRole('spinbutton', { name: /^angle/iu }))
		await user.clear(screen.getByRole('spinbutton', { name: /^angular velocity/iu }))
		const executeButton = screen.getByRole('button', { name: /execute/iu })

		await user.click(executeButton)

		expect(executeButton).toBeDisabled()
		expect(spin).not.toHaveBeenCalled()
	})

	it('holds Execute back while the angle is not a finite number', async () => {
		renderSubject({})
		const angleInput = screen.getByRole('spinbutton', { name: /^angle/iu })
		await user.clear(angleInput)
		await user.type(angleInput, '1e999')
		const executeButton = screen.getByRole('button', { name: /execute/iu })

		await user.click(executeButton)

		expect(executeButton).toBeDisabled()
		expect(spin).not.toHaveBeenCalled()
	})
})
