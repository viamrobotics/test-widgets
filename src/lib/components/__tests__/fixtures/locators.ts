import { screen } from '@testing-library/svelte'

/** The widget's status line. */
export function statusLine() {
	return screen.getByTestId('status-line')
}

/** The status line's text, trimmed. */
export function statusText() {
	return statusLine().textContent.trim()
}

/** The part of the status line drawn on screen, without the text only a screen reader gets. */
export function shownStatusText(from: HTMLElement = statusLine()) {
	const line = from.cloneNode(true)
	if (!(line instanceof HTMLElement)) throw new Error('The status line is not an HTML element')
	for (const spoken of line.querySelectorAll('.sr-only')) spoken.remove()
	return line.textContent.trim()
}

/** The Execute button. */
export function executeButton() {
	return screen.getByRole('button', { name: /execute/iu })
}

/** The Stop button. */
export function stopButton() {
	return screen.getByRole('button', { name: /^stop$/iu })
}
