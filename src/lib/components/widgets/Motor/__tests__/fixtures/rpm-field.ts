import { screen } from '@testing-library/svelte'

/** The RPM number field. */
export function rpmField() {
	return screen.getByRole('spinbutton', { name: /rpm/iu })
}
