/** The polite live region inside `container`. */
export function politeStatus(container: HTMLElement) {
	return container.querySelector('[aria-live="polite"]')
}
