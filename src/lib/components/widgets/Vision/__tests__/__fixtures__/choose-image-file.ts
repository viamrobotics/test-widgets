import { fireEvent } from '@testing-library/svelte'

import { encodeImage } from './encode-image'

/** The natural size of the image `createImageFile` draws. */
export const IMAGE_WIDTH = 400
export const IMAGE_HEIGHT = 300

/** Draws a real PNG at `IMAGE_WIDTH` by `IMAGE_HEIGHT`, so the browser can decode its size. */
export const createImageFile = async (
	name = 'scene.png',
	width = IMAGE_WIDTH,
	height = IMAGE_HEIGHT
): Promise<File> => {
	const bytes = await encodeImage(width, height, 'image/png', 'teal')
	return new File([new Uint8Array(bytes)], name, { type: 'image/png' })
}

/** Puts `file` in the widget's hidden file input, as the browser's file picker would. */
export const chooseFile = async (container: HTMLElement, file: File) => {
	const input = container.querySelector('input[type="file"]')
	if (!(input instanceof HTMLInputElement)) throw new Error('The widget rendered no file input')
	const transfer = new DataTransfer()
	transfer.items.add(file)
	input.files = transfer.files
	await fireEvent.change(input)
}
