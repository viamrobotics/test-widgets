export interface Size {
	/** The image width, resized to the natural width with a max of 66% width of the test card */
	width: number
	/** The image height, resized by the aspect ratio */
	height: number
	/** The resizing factor. For example, from 1000px to 800px would be 0.8 */
	factor: number
}

interface ContainerSizeOptions {
	maxHeight: number
	maxWidth: number
}

export const getImageSize = (image: HTMLImageElement, container: ContainerSizeOptions): Size => {
	const aspectRatio = image.naturalWidth / image.naturalHeight

	/**
	 * Portrait images
	 */
	if (image.naturalHeight > image.naturalWidth) {
		const heightNumber = Math.min(container.maxHeight, image.naturalHeight)
		return {
			width: heightNumber * aspectRatio,
			height: heightNumber,
			factor: 1 - (image.naturalHeight - heightNumber) / image.naturalHeight,
		}
	}

	/**
	 * Landscape images
	 */
	const widthNumber = Math.min(container.maxWidth, image.naturalWidth)
	return {
		width: widthNumber,
		height: widthNumber * (1 / aspectRatio),
		factor: 1 - (image.naturalWidth - widthNumber) / image.naturalWidth,
	}
}
