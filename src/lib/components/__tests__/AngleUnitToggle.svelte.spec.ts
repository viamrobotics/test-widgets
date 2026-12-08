import '../../../app.css'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import AngleUnitToggle from '../AngleUnitToggle.svelte'

describe('AngleUnitToggle', () => {
	it('names the group "Angle unit" with Degrees and Radians items', () => {
		render(AngleUnitToggle, { useRadians: false })

		const group = screen.getByRole('radiogroup', { name: 'Angle unit' })

		expect(group).toContainElement(screen.getByRole('radio', { name: 'Degrees' }))
		expect(group).toContainElement(screen.getByRole('radio', { name: 'Radians' }))
	})

	it.each([
		{ useRadians: false, checked: 'Degrees', unchecked: 'Radians' },
		{ useRadians: true, checked: 'Radians', unchecked: 'Degrees' },
	])('selects $checked while useRadians is $useRadians', ({ useRadians, checked, unchecked }) => {
		render(AngleUnitToggle, { useRadians })

		expect(screen.getByRole('radio', { name: checked })).toBeChecked()
		expect(screen.getByRole('radio', { name: unchecked })).not.toBeChecked()
	})

	it('flips the value to radians when Radians is chosen', async () => {
		render(AngleUnitToggle, { useRadians: false })

		await userEvent.click(screen.getByRole('radio', { name: 'Radians' }))

		expect(screen.getByRole('radio', { name: 'Radians' })).toBeChecked()
		expect(screen.getByRole('radio', { name: 'Degrees' })).not.toBeChecked()
	})

	it('flips the value back to degrees when Degrees is chosen', async () => {
		render(AngleUnitToggle, { useRadians: true })

		await userEvent.click(screen.getByRole('radio', { name: 'Degrees' }))

		expect(screen.getByRole('radio', { name: 'Degrees' })).toBeChecked()
	})

	it('keeps the value when the selected unit is chosen again', async () => {
		render(AngleUnitToggle, { useRadians: false })

		await userEvent.click(screen.getByRole('radio', { name: 'Degrees' }))

		expect(screen.getByRole('radio', { name: 'Degrees' })).toBeChecked()
	})
})
