/** Whether the object at `index` is hidden while `focusedIndex` is in focus. `undefined` shows every object. */
export const isObjectHidden = (focusedIndex: number | undefined, index: number): boolean =>
	focusedIndex !== undefined && focusedIndex !== index

/** Whether the camera's backdrop cloud is hidden while `focusedIndex` is in focus. */
export const isBackdropHidden = (focusedIndex: number | undefined): boolean =>
	focusedIndex !== undefined
