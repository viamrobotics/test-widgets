import { screen } from '@testing-library/svelte'

/** The Keyboard control toggle. */
export function toggle() {
	return screen.getByRole('button', { name: 'Keyboard control' })
}

/** The Forward (W) drive pad. */
export function forwardPad() {
	return screen.getByRole('button', { name: 'Forward (W)' })
}
