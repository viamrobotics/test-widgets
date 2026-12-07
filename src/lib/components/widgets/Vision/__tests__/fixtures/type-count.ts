import { screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'

/** Replaces the Count field with `text`, leaving it empty when `text` is empty. */
export async function typeCount(text: string) {
	const field = screen.getByRole('spinbutton', { name: 'Count' })
	await userEvent.clear(field)
	if (text !== '') await userEvent.type(field, text)
}
