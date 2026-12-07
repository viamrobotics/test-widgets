import { screen } from '@testing-library/svelte'

/** The Reset zero button. */
export function resetZeroButton() {
	return screen.getByRole('button', { name: 'Reset zero' })
}
