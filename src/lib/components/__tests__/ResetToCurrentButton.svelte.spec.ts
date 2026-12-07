import '../../../app.css'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import ResetToCurrentButton from '../ResetToCurrentButton.svelte'

const MIN_TARGET_PX = 24

function renderButton(isEdited: boolean) {
	const onreset = vi.fn()
	render(ResetToCurrentButton, { label: 'X', current: '64.01 mm', isEdited, onreset })
	return { onreset }
}

function queryButton() {
	return screen.getByLabelText('Reset X to 64.01 mm')
}

describe('ResetToCurrentButton', () => {
	it('has a hit box of at least 24 by 24 CSS pixels', () => {
		renderButton(true)

		const { width, height } = queryButton().getBoundingClientRect()

		expect(width).toBeGreaterThanOrEqual(MIN_TARGET_PX)
		expect(height).toBeGreaterThanOrEqual(MIN_TARGET_PX)
	})

	it('calls onreset on a press while edited', async () => {
		const { onreset } = renderButton(true)

		await userEvent.click(queryButton())

		expect(onreset).toHaveBeenCalledTimes(1)
	})

	it('opens the reset tooltip when the pointer rests on an edited field', async () => {
		renderButton(true)

		await userEvent.hover(queryButton())

		expect(await screen.findByRole('tooltip')).toHaveTextContent('Reset to 64.01 mm')
	})

	it('hides the button from the accessibility tree while unedited', () => {
		renderButton(false)

		expect(screen.queryByRole('button')).not.toBeInTheDocument()
	})

	it('keeps the button out of the tab order while unedited', async () => {
		renderButton(false)

		await userEvent.tab()

		expect(queryButton()).not.toHaveFocus()
	})

	it('names the button by the label and current props', () => {
		render(ResetToCurrentButton, {
			label: 'θ',
			current: '1.57 rad',
			isEdited: true,
			onreset: vi.fn(),
		})

		expect(screen.getByRole('button', { name: 'Reset θ to 1.57 rad' })).toBeInTheDocument()
	})
})
