import type { ComponentProps } from 'svelte'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../Move.svelte'

const BUSY_REASON = 'Wait for the move in flight to finish.'

describe('Servo Move', () => {
	let user: ReturnType<typeof userEvent.setup>
	let moveTo: ReturnType<typeof vi.fn<(angle: number) => void>>

	beforeEach(() => {
		user = userEvent.setup()
		moveTo = vi.fn<(angle: number) => void>()
	})

	const renderSubject = (props: Partial<ComponentProps<typeof Subject>>) =>
		render(Subject, {
			currentPosition: 0,
			min: 0,
			max: 180,
			moveTo,
			isBusy: false,
			...props,
		})

	const angleField = () => screen.getByRole('spinbutton', { name: /desired angle/iu })
	const restoreButton = () => screen.getByRole('button', { name: /reset desired angle/iu })
	const executeButton = () => screen.getByRole('button', { name: /execute/iu })

	const typeAngle = async (typed: string) => {
		await user.clear(angleField())
		await user.type(angleField(), typed)
	}

	it('starts the field at the current position, with the restore button disabled', () => {
		renderSubject({ currentPosition: 45 })

		expect(angleField()).toHaveValue(45)
		expect(restoreButton()).toHaveAttribute('aria-disabled', 'true')
	})

	it('keeps a typed angle when the live position changes', async () => {
		const { rerender } = renderSubject({ currentPosition: 45 })
		await typeAngle('120')

		await rerender({ currentPosition: 50 })

		expect(angleField()).toHaveValue(120)
		expect(restoreButton()).toHaveAccessibleName('Reset desired angle to 50°')
	})

	it('resets the field to the live position from the restore button', async () => {
		const { rerender } = renderSubject({ currentPosition: 45 })
		await typeAngle('120')
		await rerender({ currentPosition: 50 })

		await user.click(restoreButton())

		expect(angleField()).toHaveValue(50)
		expect(restoreButton()).toHaveAttribute('aria-disabled', 'true')
	})

	it('calls moveTo with the desired angle when the Execute button is clicked', async () => {
		renderSubject({})

		await typeAngle('90')
		await user.click(executeButton())

		expect(moveTo).toHaveBeenCalledWith(90)
	})

	it.each([
		{ typed: '-1', min: 0, max: 180, message: 'Desired angle must be between 0° and 180°' },
		{ typed: '181', min: 0, max: 180, message: 'Desired angle must be between 0° and 180°' },
		{ typed: '10', min: 20, max: 270, message: 'Desired angle must be between 20° and 270°' },
	])(
		'puts the field in the error state with the visible hint "$message" while $typed is typed',
		async ({ typed, min, max, message }) => {
			renderSubject({ min, max })

			await typeAngle(typed)

			expect(angleField()).toBeInvalid()
			expect(screen.getByText(message)).toBeVisible()
			expect(angleField()).toHaveAccessibleDescription(expect.stringContaining(message))
		}
	)

	it.each([
		{ typed: '200', min: 0, max: 180, expected: 180 },
		{ typed: '10', min: 20, max: 270, expected: 20 },
		{ typed: '270', min: 20, max: 270, expected: 270 },
	])(
		'sets $typed to $expected when the field is left with a range of $min to $max',
		async ({ typed, min, max, expected }) => {
			renderSubject({ min, max, currentPosition: 45 })

			await typeAngle(`${typed}{Tab}`)
			await user.click(executeButton())

			expect(angleField(), 'the field').toHaveValue(expected)
			expect(moveTo, 'the sent angle').toHaveBeenCalledWith(expected)
		}
	)

	it('starts empty and holds Execute back before the first read', () => {
		renderSubject({ currentPosition: undefined })

		expect(angleField()).toHaveValue(null)
		expect(executeButton()).toHaveAccessibleDescription('Enter a desired angle')
	})

	it('fills the field when the first read arrives', async () => {
		const { rerender } = renderSubject({ currentPosition: undefined })

		await rerender({ currentPosition: 45 })

		expect(angleField()).toHaveValue(45)
	})

	it('sends an angle typed before the first read', async () => {
		renderSubject({ currentPosition: undefined })

		await user.type(angleField(), '90{Tab}')
		await user.click(executeButton())

		expect(moveTo).toHaveBeenCalledWith(90)
	})

	it('disables the reset button while there is no read to reset to', async () => {
		renderSubject({ currentPosition: undefined })

		await user.type(angleField(), '90{Tab}')

		expect(restoreButton()).toHaveAttribute('aria-disabled', 'true')
	})

	it.each([
		{ typed: '', reason: 'Enter a desired angle' },
		{ typed: '90.5', reason: 'Desired angle must be a whole number of degrees' },
	])('describes Execute with "$reason" when "$typed" is typed', async ({ typed, reason }) => {
		renderSubject({ currentPosition: 45 })

		await typeAngle(`${typed}{Tab}`)

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).toHaveAccessibleDescription(reason)
	})

	it.each([
		{ typed: '', reason: 'Enter a desired angle' },
		{ typed: '90.5', reason: 'Desired angle must be a whole number of degrees' },
	])(
		'shows "$reason" under the field and names it as the field description',
		async ({ typed, reason }) => {
			renderSubject({ currentPosition: 45 })

			await typeAngle(`${typed}{Tab}`)

			expect(angleField()).toBeInvalid()
			expect(screen.getByText(reason, { selector: 'p' })).toBeVisible()
			expect(angleField()).toHaveAccessibleDescription(expect.stringContaining(reason))
		}
	)

	it('sends no move for an angle that is not a whole number', async () => {
		renderSubject({})
		await typeAngle('90.5{Tab}')

		await user.click(executeButton())

		expect(moveTo).not.toHaveBeenCalled()
	})

	it('gives Execute no description for a valid angle', () => {
		renderSubject({ currentPosition: 45 })

		expect(executeButton()).toHaveAccessibleDescription('')
	})

	it('holds Execute back while another servo move is in flight, and says to wait', () => {
		renderSubject({ isBusy: true })

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(executeButton()).toHaveAccessibleDescription(BUSY_REASON)
	})

	it('says to wait over an empty field while another servo move is in flight', () => {
		renderSubject({ currentPosition: undefined, isBusy: true })

		expect(executeButton()).toHaveAccessibleDescription(BUSY_REASON)
	})

	it('sends no move from Execute while another servo move is in flight', async () => {
		renderSubject({ isBusy: true })

		await user.click(executeButton())

		expect(moveTo).not.toHaveBeenCalled()
	})
})
