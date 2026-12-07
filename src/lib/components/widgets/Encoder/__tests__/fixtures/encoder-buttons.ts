import { screen } from '@testing-library/svelte'

/** The Reset to zero button. */
export function resetButton() {
	return screen.getByRole('button', { name: 'Reset to zero' })
}
