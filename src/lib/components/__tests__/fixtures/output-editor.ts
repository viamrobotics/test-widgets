import { screen } from '@testing-library/svelte'

/** The read-only JSON editor a widget writes its result to. */
export function outputEditor() {
	return screen.getByRole('textbox', { name: 'Output' })
}
