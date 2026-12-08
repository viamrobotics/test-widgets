// Any other value is read as fill.
type ObjectFit = 'contain' | 'cover' | 'fill'

// In the source image's own pixels and as a fraction of its size.
interface PixelUnderCursor {
	x: number
	y: number
	fractionX: number
	fractionY: number
}

interface PixelUnderCursorInput {
	// In CSS pixels from the element box's top left corner.
	offsetX: number
	offsetY: number
	boxWidth: number
	boxHeight: number
	sourceWidth: number
	sourceHeight: number
	objectFit: string
}

/**
 * The source image's pixel under the cursor, for an image or video drawn centered in its box at
 * `objectFit`. A cursor over a letterbox bar clamps to the nearest edge of the image.
 */
export function pixelUnderCursor(input: PixelUnderCursorInput): PixelUnderCursor {
	const { sourceWidth, sourceHeight } = input
	if (sourceWidth <= 0 || sourceHeight <= 0 || input.boxWidth <= 0 || input.boxHeight <= 0) {
		return { x: 0, y: 0, fractionX: 0, fractionY: 0 }
	}

	const { scaleX, scaleY } = scaleFor(toObjectFit(input.objectFit), input)
	const drawnLeft = (input.boxWidth - sourceWidth * scaleX) / 2
	const drawnTop = (input.boxHeight - sourceHeight * scaleY) / 2
	const x = clamp((input.offsetX - drawnLeft) / scaleX, sourceWidth)
	const y = clamp((input.offsetY - drawnTop) / scaleY, sourceHeight)

	return { x, y, fractionX: x / sourceWidth, fractionY: y / sourceHeight }
}

function toObjectFit(value: string): ObjectFit {
	if (value === 'contain' || value === 'cover') return value
	return 'fill'
}

function clamp(value: number, max: number) {
	return Math.min(Math.max(value, 0), max)
}

// Contain and cover keep the ratio, fill does not.
function scaleFor(fit: ObjectFit, input: PixelUnderCursorInput) {
	const scaleX = input.boxWidth / input.sourceWidth
	const scaleY = input.boxHeight / input.sourceHeight
	if (fit === 'contain') {
		const scale = Math.min(scaleX, scaleY)
		return { scaleX: scale, scaleY: scale }
	}

	if (fit === 'cover') {
		const scale = Math.max(scaleX, scaleY)
		return { scaleX: scale, scaleY: scale }
	}

	return { scaleX, scaleY }
}
