import { screen } from '@testing-library/svelte'

/** The desired angle field of the Move widget. */
export function angleField() {
	return screen.getByRole('spinbutton', { name: /desired angle/iu })
}

/** The Max field of the Move to control. */
export function maxField() {
	return screen.getByRole('spinbutton', { name: 'Max' })
}

/** The +5° stepper of the Quick move widget. */
export function increase() {
	return screen.getByRole('button', { name: /^\+5°,/u })
}
