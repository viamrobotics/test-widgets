import { screen } from '@testing-library/svelte'

/** The Frequency number field. */
export function frequencyField() {
	return screen.getByRole('spinbutton', { name: 'Frequency' })
}

/** The Duty cycle number field. */
export function dutyCycleField() {
	return screen.getByRole('spinbutton', { name: 'Duty cycle' })
}

/** The Duration number field. */
export function durationField() {
	return screen.getByRole('spinbutton', { name: /duration/iu })
}
