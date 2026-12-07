import { screen } from '@testing-library/svelte'

/** The Play button. */
export function playButton() {
	return screen.getByRole('button', { name: 'Play' })
}

/** The Start stream button. */
export function startButton() {
	return screen.getByRole('button', { name: 'Start stream' })
}

/** The Sample rate spinbutton. */
export function sampleRateField() {
	return screen.getByRole('spinbutton', { name: /Sample rate/u })
}

/** The Channels spinbutton. */
export function channelsField() {
	return screen.getByRole('spinbutton', { name: /Channels/u })
}
