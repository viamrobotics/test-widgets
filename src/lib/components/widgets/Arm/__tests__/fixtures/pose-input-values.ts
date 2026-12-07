import { screen } from '@testing-library/svelte'

/** The numeric value of every spinbutton on screen, in document order. */
export function poseInputValues(): number[] {
	return screen.getAllByRole('spinbutton').map((input) => {
		if (!(input instanceof HTMLInputElement)) throw new Error('A spinbutton is not an input')
		return input.valueAsNumber
	})
}
