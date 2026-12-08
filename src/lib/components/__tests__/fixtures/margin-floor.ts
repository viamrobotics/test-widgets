/**
 * The least room in px a layout spec keeps between a width it tests and the width where the
 * layout changes. It covers the difference in glyph widths between platforms.
 */
export const MARGIN_FLOOR_PX = 32

/** The narrowest width in px at which `row` holds its children on one line. */
export function measureOneLineWidth(row: HTMLElement) {
	const { width } = row.style
	row.style.width = 'min-content'
	const needed = row.getBoundingClientRect().width
	row.style.width = width
	return needed
}
