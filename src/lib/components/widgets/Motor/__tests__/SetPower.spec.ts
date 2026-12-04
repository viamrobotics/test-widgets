import type { ComponentProps } from 'svelte'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../SetPower.svelte'

describe('Motor SetPower', () => {
	let user: ReturnType<typeof userEvent.setup>
	let setPower: (power: number) => void

	beforeEach(() => {
		user = userEvent.setup()
		setPower = vi.fn()
	})

	const renderSubject = (props: Partial<ComponentProps<typeof Subject>>) =>
		render(Subject, {
			setPower,
			...props,
		})

	it('calls setPower with the correct power value when Set power button is clicked', async () => {
		renderSubject({})

		const numericInput = screen.getByRole('spinbutton', { name: 'Power' })
		await user.clear(numericInput)
		await user.type(numericInput, '-0.3')

		const moveButton = screen.getByRole('button', { name: /^set power$/iu })
		await user.click(moveButton)

		expect(setPower).toHaveBeenCalledWith(-0.3)
	})

	it('describes the power field with its hint', () => {
		renderSubject({})

		expect(screen.getByRole('spinbutton', { name: 'Power' })).toHaveAccessibleDescription(
			/in the range of –1\.0 to 1\.0/u
		)
	})

	it('steps the power by 0.1 without calling setPower', async () => {
		renderSubject({})

		const powerInput = screen.getByRole('spinbutton', { name: 'Power' })
		await user.click(powerInput)
		await user.keyboard('{ArrowUp}')

		expect(powerInput).toHaveValue(0.6)
		expect(setPower).not.toHaveBeenCalled()
	})

	const enterPower = async (entered: string) => {
		const numericInput = screen.getByRole('spinbutton', { name: 'Power' })
		await user.clear(numericInput)
		await user.paste(entered)
		return numericInput
	}

	it.each(['', '1.5', '-2'])('does not send a power of "%s"', async (entered) => {
		renderSubject({})

		const numericInput = await enterPower(entered)

		expect(numericInput).toHaveAttribute('aria-invalid', 'true')

		const moveButton = screen.getByRole('button', { name: /^set power$/iu })
		expect(moveButton).toHaveAttribute('aria-disabled', 'true')
		await user.click(moveButton)

		expect(setPower).not.toHaveBeenCalled()
	})

	it.each(['-1', '1'])('sends the boundary power of %s', async (typed) => {
		renderSubject({})

		const numericInput = screen.getByRole('spinbutton', { name: 'Power' })
		await user.clear(numericInput)
		await user.type(numericInput, typed)
		await user.click(screen.getByRole('button', { name: /^set power$/iu }))

		expect(setPower).toHaveBeenCalledExactlyOnceWith(Number(typed))
	})

	it('sends the untouched default power of 0.5', async () => {
		renderSubject({})

		await user.click(screen.getByRole('button', { name: /^set power$/iu }))

		expect(setPower).toHaveBeenCalledExactlyOnceWith(0.5)
	})

	it.each(['', '1.5', '-2'])(
		'explains a power of "%s" in a visible error under the field',
		async (entered) => {
			renderSubject({})

			const numericInput = await enterPower(entered)

			expect(screen.getByText('Enter a power from -1 to 1.')).toBeVisible()
			expect(numericInput).toHaveAccessibleDescription(
				expect.stringContaining('Enter a power from -1 to 1.')
			)
		}
	)

	it('says what to enter in the held-back button description, without a second copy of the error', async () => {
		renderSubject({})

		await user.clear(screen.getByRole('spinbutton', { name: 'Power' }))
		const moveButton = screen.getByRole('button', { name: /^set power$/iu })
		moveButton.focus()

		expect(moveButton).toHaveAccessibleDescription('Enter a power from -1 to 1.')
		expect(screen.getAllByText('Enter a power from -1 to 1.')).toHaveLength(1)
	})

	it('says why Set power is held back while another motion call is in flight, on focus', async () => {
		renderSubject({ isBusy: true })

		const moveButton = screen.getByRole('button', { name: /^set power$/iu })
		moveButton.focus()

		expect(moveButton).toHaveAttribute('aria-disabled', 'true')
		expect(moveButton).not.toHaveAttribute('disabled')
		expect(moveButton).toHaveAccessibleDescription('Wait for the motor move in flight to finish.')

		await user.click(moveButton)

		expect(setPower).not.toHaveBeenCalled()
	})
})
