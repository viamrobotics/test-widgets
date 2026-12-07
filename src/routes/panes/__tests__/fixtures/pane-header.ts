import { within } from '@testing-library/svelte'

/** Queries within the header of the pane with this id. */
export function paneHeader(paneId: string) {
	const header = document.querySelector(`[data-pane-id="${paneId}"] [data-pane-header]`)
	if (!(header instanceof HTMLElement)) throw new Error(`No header for pane ${paneId}`)
	return within(header)
}

/** The text of an element with its whitespace runs collapsed to one space. */
export function flatText(element: Element) {
	return element.textContent?.replaceAll(/\s+/gu, ' ').trim()
}

/** The path data of the resource glyph in the header of the pane with this id. */
export function paneHeaderGlyph(paneId: string) {
	return document
		.querySelector(`[data-pane-id="${paneId}"] [data-pane-header] svg`)
		?.querySelector('path')
		?.getAttribute('d')
}
