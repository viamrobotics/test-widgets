import { screen, within } from '@testing-library/svelte'

/** Queries within the header of the pane with this id. */
export const paneHeader = (paneId: string) => {
	const header = document.querySelector(`[data-pane-id="${paneId}"] [data-pane-header]`)
	if (!(header instanceof HTMLElement)) throw new Error(`No header for pane ${paneId}`)
	return within(header)
}

/** The text of an element with its whitespace runs collapsed to one space. */
export const flatText = (element: Element) => element.textContent?.replaceAll(/\s+/gu, ' ').trim()

/** Queries within one resource's branch of the resource tree, so another resource's row never matches. */
export const resourceBranch = (resourceName: string) => {
	const branch = within(screen.getByRole('tree', { name: 'Resources' }))
		.getAllByRole('treeitem')
		.find((item) => item.hasAttribute('aria-expanded') && within(item).queryByText(resourceName))
	if (!branch) throw new Error(`No tree branch for ${resourceName}`)
	return within(branch)
}

/** The path data of the resource glyph in the header of the pane with this id. */
export const paneHeaderGlyph = (paneId: string) =>
	document
		.querySelector(`[data-pane-id="${paneId}"] [data-pane-header] svg`)
		?.querySelector('path')
		?.getAttribute('d')
