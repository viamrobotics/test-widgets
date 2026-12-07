import { screen } from '@testing-library/svelte'

/** The Open button. */
export function open() {
	return screen.getByRole('button', { name: 'Open' })
}

/** The Grab button. */
export function grab() {
	return screen.getByRole('button', { name: 'Grab' })
}
