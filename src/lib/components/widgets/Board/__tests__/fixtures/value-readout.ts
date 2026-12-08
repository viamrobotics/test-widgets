import { screen } from '@testing-library/svelte'

/** The Value group of a row. */
export function valueReadout() {
	return screen.getByRole('group', { name: 'Value' })
}
