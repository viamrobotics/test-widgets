import { screen } from '@testing-library/svelte'

/** The Forward button. */
export function forward() {
	return screen.getByRole('button', { name: /forward/iu })
}

/** The Backward button. */
export function backward() {
	return screen.getByRole('button', { name: /backward/iu })
}
