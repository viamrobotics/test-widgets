import { screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'

/** The Get button. */
export function queryButton() {
	return screen.getByRole('button', { name: 'Get' })
}

/** Clicks the Get button. */
export function pressGet() {
	return userEvent.click(queryButton())
}
