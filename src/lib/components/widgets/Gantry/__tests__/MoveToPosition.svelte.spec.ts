import type { ComponentProps } from 'svelte'

import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../MoveToPosition.svelte'

let user: ReturnType<typeof userEvent.setup>

function renderSubject(props: Partial<ComponentProps<typeof Subject>>) {
	return render(Subject, {
		positions: [],
		moveToPosition: vi.fn(),
		hasReadFailed: false,
		...props,
	})
}

async function typeInto(input: HTMLElement, text: string) {
	await user.clear(input)
	await user.click(input)
	await user.keyboard(`${text}{Enter}`)
}

function fieldAt(fields: HTMLElement[], index: number) {
	const field = fields[index]
	if (field === undefined) throw new Error(`No field at index ${index}`)
	return field
}

function positionInputs() {
	return screen.getAllByRole('spinbutton', { name: /^position/iu })
}

function positionInput(index: number) {
	return fieldAt(positionInputs(), index)
}

function speedField(index: number) {
	return fieldAt(screen.getAllByRole('spinbutton', { name: /speed/iu }), index)
}

async function typeZeroSpeed() {
	await typeInto(screen.getByRole('spinbutton', { name: /speed/iu }), '0')
}

describe('Gantry move-to-position', () => {
	beforeEach(() => {
		user = userEvent.setup()
	})

	it('renders a group for each axis with inputs for position and speed', () => {
		renderSubject({
			positions: [1, 2, 3],
		})

		expect(positionInputs()).toHaveLength(3)
		expect(screen.getAllByRole('spinbutton', { name: /speed/iu })).toHaveLength(3)
		expect(screen.getByRole('group', { name: 'Axis 0' })).toBeInTheDocument()
		expect(screen.getByRole('group', { name: 'Axis 2' })).toBeInTheDocument()
	})

	it('follows the live position until a field is edited', async () => {
		const { rerender } = renderSubject({ positions: [1, 2] })
		const first = positionInput(0)
		const second = positionInput(1)

		await typeInto(first, '5')
		await rerender({ positions: [10, 20] })

		expect(first).toHaveValue(5)
		expect(second).toHaveValue(20)
	})

	it('draws a row for an axis that appears between renders, following its live position', async () => {
		const { rerender } = renderSubject({ positions: [1, 2] })

		await rerender({ positions: [1, 2, 3] })

		expect(screen.getByRole('group', { name: 'Axis 2' })).toBeInTheDocument()
		expect(positionInput(2)).toHaveValue(3)
	})

	it('sends only the remaining axis after an axis disappears between renders', async () => {
		const moveToPosition = vi.fn()
		const { rerender } = renderSubject({ positions: [1, 2, 3], moveToPosition })

		await rerender({ positions: [1] })
		await user.click(screen.getByRole('button', { name: /execute/iu }))

		expect(screen.queryByRole('group', { name: 'Axis 1' })).not.toBeInTheDocument()
		expect(moveToPosition).toHaveBeenCalledWith([1], [50])
	})

	it('restores one axis to its current value from its restore button', async () => {
		renderSubject({ positions: [1.5, 2] })
		const axis0 = within(screen.getByRole('group', { name: 'Axis 0' }))
		const restoreName = 'Reset Axis 0 position to 1.50 mm'
		expect(axis0.getByRole('button', { name: restoreName })).toHaveAttribute(
			'aria-disabled',
			'true'
		)

		const input = axis0.getByRole('spinbutton', { name: /^position/iu })
		await typeInto(input, '9')
		await user.click(axis0.getByRole('button', { name: restoreName }))

		expect(input).toHaveValue(1.5)
		expect(axis0.getByRole('button', { name: restoreName })).toHaveAttribute(
			'aria-disabled',
			'true'
		)
	})

	it('returns every position to live and every speed to the default from Reset fields', async () => {
		const { rerender } = renderSubject({ positions: [1, 2] })
		await typeInto(positionInput(0), '42')
		await typeInto(positionInput(1), '43')
		await typeInto(speedField(1), '100')
		await rerender({ positions: [10, 20] })

		await user.click(screen.getByRole('button', { name: 'Reset fields' }))

		expect(positionInput(0)).toHaveValue(10)
		expect(positionInput(1)).toHaveValue(20)
		expect(speedField(1)).toHaveValue(50)
	})

	it('calls moveToPosition with the correct parameters when Execute button is clicked', async () => {
		const moveToPosition = vi.fn()
		renderSubject({
			positions: [1],
			moveToPosition,
		})

		await typeInto(screen.getByRole('spinbutton', { name: /^position/iu }), '5')
		await typeInto(screen.getByRole('spinbutton', { name: /speed/iu }), '100')

		await user.click(screen.getByRole('button', { name: /execute/iu }))

		expect(moveToPosition).toHaveBeenCalledWith([5], [100])
	})

	it('calls moveToPosition with every axis position and speed when Execute is clicked on a multi-axis gantry', async () => {
		const moveToPosition = vi.fn()
		renderSubject({ positions: [1, 2], moveToPosition })
		await typeInto(positionInput(1), '9')
		await typeInto(speedField(0), '20')

		await user.click(screen.getByRole('button', { name: /execute/iu }))

		expect(moveToPosition).toHaveBeenCalledWith([1, 9], [20, 50])
	})

	describe('with a speed of 0', () => {
		it('sends no move from Execute', async () => {
			const moveToPosition = vi.fn()
			renderSubject({ positions: [1], moveToPosition })
			await typeZeroSpeed()

			await user.click(screen.getByRole('button', { name: /execute/iu }))

			expect(moveToPosition).not.toHaveBeenCalled()
		})

		it('describes Execute with the reason', async () => {
			renderSubject({ positions: [1] })

			await typeZeroSpeed()

			const execute = screen.getByRole('button', { name: /execute/iu })
			expect(execute).toBeDisabled()
			expect(execute).not.toHaveAttribute('disabled')
			expect(execute).not.toHaveAttribute('aria-busy')
			expect(execute).toHaveAccessibleDescription('Enter a speed above 0 mm/s for every axis.')
		})
	})

	it('marks an empty Position field invalid and describes it with the error', async () => {
		renderSubject({ positions: [1] })

		await user.clear(screen.getByRole('spinbutton', { name: /^position/iu }))

		expect(screen.getByRole('spinbutton', { name: /^position/iu })).toHaveAccessibleDescription(
			expect.stringContaining('Enter a position.')
		)

		expect(screen.getByRole('spinbutton', { name: /^position/iu })).toBeInvalid()
	})

	it('marks an empty Speed field invalid and describes it with the error', async () => {
		renderSubject({ positions: [1] })
		const speedInput = screen.getByRole('spinbutton', { name: /speed/iu })

		await user.clear(speedInput)

		expect(speedInput).toBeInvalid()
		expect(speedInput).toHaveAccessibleDescription(
			expect.stringContaining('Enter a speed above 0 mm/s.')
		)
	})

	it('describes a drifted Position field with the warning and leaves it valid', async () => {
		const { rerender } = renderSubject({ positions: [1, 2] })
		const input = positionInput(0)
		await typeInto(input, '9')

		await rerender({ positions: [6, 2] })

		expect(input).toBeValid()
		expect(input).toHaveAccessibleDescription(
			expect.stringContaining('Gantry moved 5.00 mm since you edited axis 0.')
		)
	})

	it('shows the live position on the reset button as it changes', async () => {
		const { rerender } = renderSubject({ positions: [150] })

		await rerender({ positions: [175.5] })

		const reset = screen.getByRole('button', { name: 'Reset Axis 0 position to 175.50 mm' })
		expect(within(reset).getByText('175.50 mm', { ignore: '[aria-hidden]' })).toBeVisible()
	})

	it('draws no drift warning while the gantry moves less than 1 mm from an edited position', async () => {
		const { rerender } = renderSubject({ positions: [1, 2] })
		await typeInto(positionInput(0), '9')

		await rerender({ positions: [1.5, 2] })

		expect(screen.queryByText(/Gantry moved/u)).not.toBeInTheDocument()
	})

	it('keeps Execute focusable while another move is in flight, and says to wait', async () => {
		const moveToPosition = vi.fn()
		renderSubject({ positions: [1], moveToPosition, isBusy: true })
		const execute = screen.getByRole('button', { name: /execute/iu })

		await user.click(execute)

		expect(execute).toBeDisabled()
		expect(execute).not.toHaveAttribute('disabled')
		expect(execute).not.toHaveAttribute('aria-busy')
		expect(execute).toHaveAccessibleDescription('Wait for the move in flight to finish.')
		expect(moveToPosition).not.toHaveBeenCalled()
	})

	it('describes Execute with the busy reason over the invalid-speed reason', async () => {
		renderSubject({ positions: [1], isBusy: true })

		await user.clear(screen.getByRole('spinbutton', { name: /speed/iu }))

		const execute = screen.getByRole('button', { name: /execute/iu })
		expect(execute).toBeDisabled()
		expect(execute).not.toHaveAttribute('disabled')
		expect(execute).not.toHaveAttribute('aria-busy')
		expect(execute).toHaveAccessibleDescription('Wait for the move in flight to finish.')
	})

	it('describes Execute with the reason while a position is empty', async () => {
		renderSubject({ positions: [1] })

		await user.clear(screen.getByRole('spinbutton', { name: /^position/iu }))

		const execute = screen.getByRole('button', { name: /execute/iu })
		expect(execute).toBeDisabled()
		expect(execute).not.toHaveAttribute('disabled')
		expect(execute).not.toHaveAttribute('aria-busy')
		expect(execute).toHaveAccessibleDescription('Enter a position for every axis.')
	})

	it('gives Execute no description while every field is valid', () => {
		renderSubject({ positions: [1] })

		const execute = screen.getByRole('button', { name: /execute/iu })
		expect(execute).not.toBeDisabled()
		expect(execute).toHaveAccessibleDescription('')
	})
})
