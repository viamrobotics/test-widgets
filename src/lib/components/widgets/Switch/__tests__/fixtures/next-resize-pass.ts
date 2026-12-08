/** Resolves on the next resize observation of `node`. */
export function nextResizePass(node: HTMLElement) {
	return new Promise<void>((resolve) => {
		const observer = new ResizeObserver(() => {
			observer.disconnect()
			resolve()
		})

		observer.observe(node)
	})
}
