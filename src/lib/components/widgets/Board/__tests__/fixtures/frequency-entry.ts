import userEvent from '@testing-library/user-event'

import { frequencyField } from './pin-fields'

/** Clears the Frequency field, then types `text` unless it is empty. */
export async function enterFrequency(text: string) {
	await userEvent.clear(frequencyField())
	if (text !== '') await userEvent.type(frequencyField(), text)
}
