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

const FIELD_SELECTOR =
	'input, select, textarea, [role="spinbutton"], [role="slider"], [role="combobox"]'

/** A row of fields whose layout depends on the width it gets. */
export interface FieldRow {
	element: HTMLElement
	/** `point` is a `Point` axes row, `grid` a `field-grid`, `wrap` any other wrapping flex row. */
	kind: 'point' | 'grid' | 'wrap'
}

/** Every row under `box` that holds a field and can wrap, stack, or overflow. */
export function queryFieldRows(box: HTMLElement): FieldRow[] {
	const rows: FieldRow[] = []
	for (const element of box.querySelectorAll<HTMLElement>('*')) {
		if (!element.querySelector(FIELD_SELECTOR)) continue
		if (Object.hasOwn(element.dataset, 'pointAxes')) rows.push({ element, kind: 'point' })
		else if (element.classList.contains('field-grid')) rows.push({ element, kind: 'grid' })
		else if (getComputedStyle(element).flexWrap === 'wrap') rows.push({ element, kind: 'wrap' })
	}
	return rows
}

function countLines(row: HTMLElement) {
	// Children on one line overlap vertically whatever their alignment, and the next line starts below them.
	const rects = [...row.children]
		.filter((child) => !['absolute', 'fixed'].includes(getComputedStyle(child).position))
		.map((child) => child.getBoundingClientRect())
		.filter((rect) => rect.width > 0 && rect.height > 0)
		.toSorted((first, second) => first.top - second.top)
	let lines = 0
	let lineBottom = Number.NEGATIVE_INFINITY
	for (const rect of rects) {
		if (rect.top >= lineBottom - 0.5) lines += 1
		lineBottom = Math.max(lineBottom, rect.bottom)
	}
	return lines
}

function clipsAField(row: HTMLElement) {
	return [...row.querySelectorAll<HTMLElement>('input, [role="spinbutton"]')].some((field) => {
		const group = field.closest<HTMLElement>('[data-field-state], .input-group')
		return (
			field.scrollWidth > field.clientWidth ||
			(group !== null && group.scrollWidth > group.clientWidth)
		)
	})
}

/**
 * Whether `row` sits on one line with no field clipped and nothing overflowing. A `field-grid`
 * row has no line count, so only overflow and clipping decide it.
 */
export function holdsOneLine({ element, kind }: FieldRow) {
	return (
		(kind === 'grid' || countLines(element) <= 1) &&
		!Object.hasOwn(element.dataset, 'stacked') &&
		element.scrollWidth <= element.clientWidth &&
		!clipsAField(element)
	)
}

/** A name for `row` a failure message can point at: its group's name, or its fields' names. */
export function nameFieldRow({ element }: FieldRow) {
	const group = element.closest('[role="group"]')
	const labelledBy = group?.getAttribute('aria-labelledby')?.split(' ')[0]
	const groupName =
		group?.getAttribute('aria-label') ??
		(labelledBy
			? document.querySelector(`#${CSS.escape(labelledBy)}`)?.textContent.trim()
			: undefined)
	if (groupName) return groupName
	const fieldNames = Array.from(element.querySelectorAll<HTMLElement>(FIELD_SELECTOR), (field) => {
		const id = field.getAttribute('id')
		const label = id ? document.querySelector(`label[for="${CSS.escape(id)}"]`) : null
		return field.getAttribute('aria-label') ?? label?.textContent.trim() ?? field.tagName
	})
	return fieldNames.join(', ')
}
