import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { tick } from 'svelte'
import { beforeEach, describe, expect, it } from 'vitest'

import { type ArmJogSteps, createArmJogSteps } from '../arm-jog-steps.svelte'
import Subject, { type ArmStepField } from '../ArmStepsFolder.svelte'

let steps: ArmJogSteps

function stepInput(label: string) {
	return screen.getByRole('spinbutton', { name: label })
}

async function typeValue(label: string, value: string) {
	await userEvent.tripleClick(stepInput(label))
	await userEvent.keyboard(value)
}

function outOfRangeCases(min: number, max: number) {
	return [
		{ side: 'above', typed: String(max * 10), written: max },
		{ side: 'below', typed: '-3', written: min },
	]
}

async function renderOpen(steps: ArmJogSteps, fields: readonly ArmStepField[]) {
	render(Subject, { props: { steps, fields } })
	await userEvent.click(screen.getByRole('button', { name: /Steps/u }))
}

describe('ArmStepsFolder', () => {
	beforeEach(() => {
		steps = createArmJogSteps()
	})

	it('starts closed, with no field showing', () => {
		render(Subject, { props: { steps, fields: ['position'] } })

		expect(screen.queryByRole('spinbutton', { name: 'Position step' })).not.toBeInTheDocument()
	})

	it('shows only the named fields', async () => {
		await renderOpen(steps, ['position', 'straight-line'])

		expect(screen.getByRole('spinbutton', { name: 'Position step' })).toHaveValue(10)
		expect(screen.getByRole('checkbox', { name: 'Move in a straight line' })).toBeChecked()
		expect(screen.queryByRole('spinbutton', { name: 'Orientation step' })).not.toBeInTheDocument()
		expect(screen.queryByRole('spinbutton', { name: 'Joint step' })).not.toBeInTheDocument()
	})

	it('shows the fields in the order named', async () => {
		await renderOpen(steps, ['joint', 'orientation'])

		const joint = screen.getByRole('spinbutton', { name: 'Joint step' })
		const orientation = screen.getByRole('spinbutton', { name: 'Orientation step' })
		expect(joint.compareDocumentPosition(orientation)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
	})

	describe.each([
		{
			field: 'position',
			label: 'Position step',
			key: 'positionMillimeters',
			min: 1,
			max: 100,
			hint: 'Position step: enter 1 to 100 mm.',
		},
		{
			field: 'orientation',
			label: 'Orientation step',
			key: 'orientationDegrees',
			min: 1,
			max: 45,
			hint: 'Orientation step: enter 1 to 45 °.',
		},
		{
			field: 'joint',
			label: 'Joint step',
			key: 'jointDegrees',
			min: 1,
			max: 45,
			hint: 'Joint step: enter 1 to 45 °.',
		},
	] as const)('the $label field', ({ field, label, key, min, max, hint }) => {
		it('has its range', async () => {
			await renderOpen(steps, [field])

			expect(stepInput(label)).toHaveAttribute('min', String(min))
			expect(stepInput(label)).toHaveAttribute('max', String(max))
		})

		it('writes a value inside its range', async () => {
			await renderOpen(steps, [field])

			await typeValue(label, '7')

			expect(steps[key]).toBe(7)
			expect(stepInput(label)).not.toHaveAttribute('aria-invalid')
			expect(screen.queryByText(hint)).not.toBeInTheDocument()
		})

		it.each(outOfRangeCases(min, max))(
			'writes $written for a value typed $side its range',
			async ({ typed, written }) => {
				await renderOpen(steps, [field])

				await typeValue(label, typed)

				expect(steps[key]).toBe(written)
			}
		)

		it.each(outOfRangeCases(min, max))(
			'says why while a value typed $side its range is in the field',
			async ({ typed }) => {
				await renderOpen(steps, [field])

				await typeValue(label, typed)

				expect(stepInput(label)).toHaveAttribute('aria-invalid', 'true')
				expect(screen.getByText(hint)).toBeVisible()
				expect(stepInput(label)).toHaveAccessibleDescription(expect.stringContaining(hint))
			}
		)

		it('follows a step size changed elsewhere', async () => {
			await renderOpen(steps, [field])

			steps[key] = max - 1

			await tick()

			expect(stepInput(label)).toHaveValue(max - 1)
		})

		it('steps by one on ArrowUp', async () => {
			await renderOpen(steps, [field])
			await typeValue(label, '7')

			await userEvent.keyboard('{ArrowUp}')

			expect(steps[key]).toBe(8)
		})

		it('steps by one on ArrowDown', async () => {
			await renderOpen(steps, [field])
			await typeValue(label, '7')

			await userEvent.keyboard('{ArrowDown}')

			expect(steps[key]).toBe(6)
		})

		it('writes a non-integer entry as typed', async () => {
			await renderOpen(steps, [field])

			await typeValue(label, '2.5')

			expect(steps[key]).toBe(2.5)
		})

		it('shows the written value and drops the error once it loses focus', async () => {
			await renderOpen(steps, [field])

			await typeValue(label, String(max * 10))
			await userEvent.tab()

			expect(stepInput(label)).toHaveValue(max)
			expect(stepInput(label)).not.toHaveAttribute('aria-invalid')
			expect(screen.queryByText(hint)).not.toBeInTheDocument()
		})

		it('drops the error when the typed value comes back inside the range', async () => {
			await renderOpen(steps, [field])

			await typeValue(label, String(max * 10))
			await userEvent.keyboard('{Backspace}')

			expect(stepInput(label)).not.toHaveAttribute('aria-invalid')
			expect(screen.queryByText(hint)).not.toBeInTheDocument()
		})

		it('keeps the last written step while the field is emptied', async () => {
			await renderOpen(steps, [field])
			await typeValue(label, '7')

			await userEvent.clear(stepInput(label))

			expect(steps[key]).toBe(7)
			expect(stepInput(label)).not.toHaveAttribute('aria-invalid')
		})
	})

	it('shows the straight line checkbox unchecked when steps start without it', async () => {
		steps.isStraightLine = false

		await renderOpen(steps, ['straight-line'])

		expect(screen.getByRole('checkbox', { name: 'Move in a straight line' })).not.toBeChecked()
	})

	it('writes the straight line checkbox into steps', async () => {
		await renderOpen(steps, ['straight-line'])

		await userEvent.click(screen.getByRole('checkbox', { name: 'Move in a straight line' }))

		expect(steps.isStraightLine).toBe(false)
	})
})
