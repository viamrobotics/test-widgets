/** The `data-pane-id` of every pane in the document, in order. */
export function paneIds() {
	return [...document.querySelectorAll<HTMLElement>('[data-pane-id]')].map(
		(pane) => pane.dataset.paneId
	)
}
