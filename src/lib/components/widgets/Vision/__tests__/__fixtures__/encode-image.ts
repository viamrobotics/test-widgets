/** Draws a solid `width` by `height` image and returns its encoded bytes, which the browser can decode. */
export const encodeImage = async (
	width: number,
	height: number,
	mimeType = 'image/png',
	fill = 'black'
): Promise<Uint8Array> => {
	const canvas = new OffscreenCanvas(width, height)
	const context = canvas.getContext('2d')
	if (context === null) throw new Error('No 2D context to draw the test image')
	context.fillStyle = fill
	context.fillRect(0, 0, width, height)
	const blob = await canvas.convertToBlob({ type: mimeType })
	return new Uint8Array(await blob.arrayBuffer())
}
