import '../../../app.css'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import AngleUnitToggle from '../AngleUnitToggle.svelte'

describe('AngleUnitToggle', () => {
	it('names the group "Angle unit" with Degrees and Radians items', () => {
		render(AngleUnitToggle, { useRadians: false, onToggle: vi.fn() })

		const group = screen.getByRole('radiogroup', { name: 'Angle unit' })

		expect(group).toContainElement(screen.getByRole('radio', { name: 'Degrees' }))
		expect(group).toContainElement(screen.getByRole('radio', { name: 'Radians' }))
	})

	it.each([
		{ useRadians: false, checked: 'Degrees', unchecked: 'Radians' },
		{ useRadians: true, checked: 'Radians', unchecked: 'Degrees' },
	])('selects $checked while useRadians is $useRadians', ({ useRadians, checked, unchecked }) => {
		render(AngleUnitToggle, { useRadians, onToggle: vi.fn() })

		expect(screen.getByRole('radio', { name: checked })).toBeChecked()
		expect(screen.getByRole('radio', { name: unchecked })).not.toBeChecked()
	})

	it('calls onToggle once when the other unit is chosen', async () => {
		const onToggle = vi.fn()
		render(AngleUnitToggle, { useRadians: false, onToggle })

		await userEvent.click(screen.getByRole('radio', { name: 'Radians' }))

		expect(onToggle).toHaveBeenCalledTimes(1)
	})

	it('calls nothing when the selected unit is chosen again', async () => {
		const onToggle = vi.fn()
		render(AngleUnitToggle, { useRadians: false, onToggle })

		await userEvent.click(screen.getByRole('radio', { name: 'Degrees' }))

		expect(onToggle).not.toHaveBeenCalled()
	})
})
