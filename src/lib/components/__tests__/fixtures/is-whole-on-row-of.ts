/** Whether a line of text sits left of a button, within the button's height, with none of it cut. */
export function isWholeOnRowOf(line: HTMLElement, button: HTMLElement): boolean {
	const lineBox = line.getBoundingClientRect()
	const buttonBox = button.getBoundingClientRect()
	const isOnRow = lineBox.top >= buttonBox.top && lineBox.bottom <= buttonBox.bottom
	const isWhole = line.scrollWidth <= line.clientWidth
	return isOnRow && isWhole && lineBox.right <= buttonBox.left
}
