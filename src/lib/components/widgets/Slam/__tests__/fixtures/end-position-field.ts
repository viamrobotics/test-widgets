import { screen, within } from '@testing-library/svelte'

/** The X or Y spinbutton of the End position group. */
export function endPositionField(axis: 'X' | 'Y') {
	return within(screen.getByRole('group', { name: 'End position' })).getByRole('spinbutton', {
		name: axis,
	})
}
