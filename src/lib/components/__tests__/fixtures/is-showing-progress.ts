/** Whether a button draws the progress dots of its own call. */
export function isShowingProgress(button: HTMLElement): boolean {
	return button.querySelector('.progress-dots') !== null
}
