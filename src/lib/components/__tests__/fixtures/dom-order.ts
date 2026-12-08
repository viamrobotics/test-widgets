/** Whether `second` comes after `first` in document order. */
export function follows(first: HTMLElement, second: HTMLElement) {
	return Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)
}
