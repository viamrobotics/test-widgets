import { screen } from '@testing-library/svelte'

/** The widget's status line. */
export function statusLine() {
	return screen.getByTestId('status-line')
}

/** The status line's text, trimmed. */
export function statusText() {
	return statusLine().textContent.trim()
}

/** The Execute button. */
export function executeButton() {
	return screen.getByRole('button', { name: /execute/iu })
}

/** The Stop button. */
export function stopButton() {
	return screen.getByRole('button', { name: /^stop$/iu })
}
