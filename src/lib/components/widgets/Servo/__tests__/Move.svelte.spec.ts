import type { ComponentProps } from 'svelte'

import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { expectHeldBack } from '#lib/components/__tests__/fixtures/expect-held-back.js'
import { executeButton } from '#lib/components/__tests__/fixtures/locators.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../Move.svelte'
import { angleField } from './fixtures/servo-fields'

const BUSY_REASON = 'Wait for the move in flight to finish.'

let user: ReturnType<typeof userEvent.setup>
let move: ReturnType<typeof vi.fn<(angle: number) => void>>

function renderSubject(props: Partial<ComponentProps<typeof Subject>>) {
	return render(Subject, {
		currentPosition: 0,
		min: 0,
		max: 180,
		move,
		isBusy: false,
		hasReadFailed: false,
		isMoving: false,
		...props,
	})
}

function restoreButton() {
	return screen.getByRole('button', { name: /reset angle/iu })
}

async function typeAngle(typed: string) {
	await user.clear(angleField())
	await user.type(angleField(), typed)
}

describe('Servo Move', () => {
	beforeEach(() => {
		user = userEvent.setup()
		move = vi.fn<(angle: number) => void>()
	})

	it('starts the field at the current position, with the restore button disabled', () => {
		renderSubject({ currentPosition: 45 })

		expect(angleField()).toHaveValue(45)
		expect(restoreButton()).toHaveAttribute('aria-disabled', 'true')
	})

	it('holds back the live angle after a read fails', async () => {
		renderSubject({ currentPosition: 45, hasReadFailed: true })

		await user.click(executeButton())

		expectHeldBack(executeButton(), "Can't read the servo's position. Enter an angle.")
		expect(move).not.toHaveBeenCalled()
	})

	it('sends a typed angle after a read fails', async () => {
		renderSubject({ currentPosition: 45, hasReadFailed: true })
		await typeAngle('120')

		await user.click(executeButton())

		expect(move).toHaveBeenCalledWith(120)
	})

	it('sends a typed angle equal to the last one read after a read fails', async () => {
		renderSubject({ currentPosition: 5, hasReadFailed: true })
		await user.tripleClick(angleField())
		await user.keyboard('5')

		await user.click(executeButton())

		expect(move).toHaveBeenCalledWith(5)
	})

	it('keeps a typed angle when the live position changes', async () => {
		const { rerender } = renderSubject({ currentPosition: 45 })
		await typeAngle('120')

		await rerender({ currentPosition: 50 })

		expect(angleField()).toHaveValue(120)
		expect(restoreButton()).toHaveAccessibleName('Reset angle to 50°')
	})

	it('resets the field to the live position from the restore button', async () => {
		const { rerender } = renderSubject({ currentPosition: 45 })
		await typeAngle('120')
		await rerender({ currentPosition: 50 })

		await user.click(restoreButton())

		expect(angleField()).toHaveValue(50)
		expect(restoreButton()).toHaveAttribute('aria-disabled', 'true')
	})

	it('calls move with the entered angle when the Execute button is clicked', async () => {
		renderSubject({})

		await typeAngle('90')
		await user.click(executeButton())

		expect(move).toHaveBeenCalledWith(90)
	})

	it.each([
		{ typed: '-1', min: 0, max: 180, message: 'Angle must be between 0° and 180°' },
		{ typed: '181', min: 0, max: 180, message: 'Angle must be between 0° and 180°' },
		{ typed: '10', min: 20, max: 270, message: 'Angle must be between 20° and 270°' },
	])(
		'puts the field in the error state and opens "$message" while $typed is typed',
		async ({ typed, min, max, message }) => {
			renderSubject({ min, max })

			// `type` would click the field again, and a click closes the open message.
			await user.clear(angleField())
			await user.keyboard(typed)

			expect(angleField()).toBeInvalid()
			expect(await screen.findByRole('tooltip')).toHaveTextContent(message)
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
			expect(move, 'the sent angle').toHaveBeenCalledWith(expected)
		}
	)

	it('shows the live angle on the reset button', async () => {
		const { rerender } = renderSubject({ currentPosition: 45 })

		await rerender({ currentPosition: 50 })

		expect(within(restoreButton()).getByText('50°')).toBeVisible()
	})

	it.each([
		{ isMoving: true, dots: 1 },
		{ isMoving: false, dots: 0 },
	])('draws $dots progress dots on Execute when isMoving is $isMoving', ({ isMoving, dots }) => {
		renderSubject({ isBusy: isMoving, isMoving })

		expect(executeButton().querySelectorAll('.progress-dots')).toHaveLength(dots)
	})

	it('starts empty and holds Execute back before the first read', () => {
		renderSubject({ currentPosition: undefined })

		expect(angleField()).toHaveValue(null)
		expect(executeButton()).toHaveAccessibleDescription('Enter an angle')
	})

	it('is not in the error state before the first read, until the user empties the field', async () => {
		renderSubject({ currentPosition: undefined })
		expect(angleField()).not.toBeInvalid()

		await user.type(angleField(), '9')
		await user.clear(angleField())

		expect(angleField()).toBeInvalid()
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

		expect(move).toHaveBeenCalledWith(90)
	})

	it('disables the reset button while there is no read to reset to', async () => {
		renderSubject({ currentPosition: undefined })

		await user.type(angleField(), '90{Tab}')

		expect(restoreButton()).toHaveAttribute('aria-disabled', 'true')
	})

	it.each([
		{ typed: '', reason: 'Enter an angle' },
		{ typed: '90.5', reason: 'Angle must be a whole number of degrees' },
	])('describes Execute with "$reason" when "$typed" is typed', async ({ typed, reason }) => {
		renderSubject({ currentPosition: 45 })

		await typeAngle(`${typed}{Tab}`)

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).toHaveAccessibleDescription(reason)
	})

	it.each([
		{ typed: '', reason: 'Enter an angle' },
		{ typed: '90.5', reason: 'Angle must be a whole number of degrees' },
	])('announces "$reason" and names it as the field description', async ({ typed, reason }) => {
		renderSubject({ currentPosition: 45 })

		await typeAngle(`${typed}{Tab}`)

		expect(angleField()).toBeInvalid()
		expect(screen.getByRole('alert')).toHaveTextContent(reason)
		expect(angleField()).toHaveAccessibleDescription(expect.stringContaining(reason))
	})

	it('sends no move for an angle that is not a whole number', async () => {
		renderSubject({})
		await typeAngle('90.5{Tab}')

		await user.click(executeButton())

		expect(move).not.toHaveBeenCalled()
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

		expect(move).not.toHaveBeenCalled()
	})
})
