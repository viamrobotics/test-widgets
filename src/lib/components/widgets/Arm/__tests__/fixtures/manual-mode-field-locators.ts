import { screen } from '@testing-library/svelte'

/** The "Enable for, seconds" field. */
export function enabledForField() {
	return screen.getByRole('spinbutton', { name: 'Enable for, seconds' })
}

/** The "Enable after, seconds" field. */
export function enableAfterField() {
	return screen.getByRole('spinbutton', { name: 'Enable after, seconds' })
}
