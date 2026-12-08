import { screen } from '@testing-library/svelte'

/** The whitespace-collapsed text of the group named `name`. */
export function rowText(name: string) {
	return screen.getByRole('group', { name }).textContent.replaceAll(/\s+/gu, ' ').trim()
}
