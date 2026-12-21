import { screen } from '@testing-library/svelte'
import { flushSync } from 'svelte'

/** The button over the media that opens the options panel of the media frame named `label`. */
export function frameOptionsButton(label: string) {
	return screen.getByRole('button', { name: `${label} options` })
}

/** The open options panel of the media frame named `label`. Throws while it is closed. */
export function frameOptionsPanel(label: string) {
	return screen.getByRole('dialog', { name: `${label} options` })
}

/**
 * The options panel of the media frame named `label`, which holds its actions and options. Opens it
 * when it is closed, so a spec can ask again after a press outside closed it.
 */
export function openFrameOptions(label: string) {
	const button = frameOptionsButton(label)
	if (button.getAttribute('aria-expanded') !== 'true') {
		button.click()
		flushSync()
	}

	return frameOptionsPanel(label)
}
