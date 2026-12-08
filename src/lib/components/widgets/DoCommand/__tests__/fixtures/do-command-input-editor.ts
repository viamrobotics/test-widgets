import { screen } from '@testing-library/svelte'

/** The DoCommand input editor. */
export function inputEditor() {
	return screen.getByRole('textbox', { name: 'Input' })
}
