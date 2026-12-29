import { screen } from '@testing-library/svelte'

/** The Set as zero button. */
export function resetButton() {
	return screen.getByRole('button', { name: 'Set as zero' })
}
