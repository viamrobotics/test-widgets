/** Whether the object at `index` is hidden while `focusedIndex` is in focus. `undefined` shows every object. */
export function isObjectHidden(focusedIndex: number | undefined, index: number): boolean {
	return focusedIndex !== undefined && focusedIndex !== index
}

/** Whether the camera's backdrop cloud is hidden while `focusedIndex` is in focus. */
export function isBackdropHidden(focusedIndex: number | undefined): boolean {
	return focusedIndex !== undefined
}
