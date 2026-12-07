import { screen } from '@testing-library/svelte'

/** The jog stepper button with the accessible name `name`. */
export function stepper(name: string) {
	return screen.getByRole('button', { name })
}
