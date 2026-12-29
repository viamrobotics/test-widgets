/** The bars across the pattern, left to right, in the order a broadcast test card shows them. */
const BAR_COLORS = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0']

/** The height of the strip under the bars that the marker travels, as a fraction of the frame. */
const STRIP_HEIGHT_FRACTION = 0.25
const STRIP_COLOR = '#181818'
const MARKER_COLOR = '#ffffff'

/** How long the marker takes to cross the frame, so it moves a clear step between one-second polls. */
const MARKER_PERIOD_MS = 4000

/** The clock's text height, as a fraction of the strip. */
const CLOCK_HEIGHT_FRACTION = 0.4

const MILLISECONDS_PER_SECOND = 1000

/**
 * Draws the demo camera's test pattern: color bars over a strip with a sweeping square and a
 * running clock. The same size and time always draw the same frame.
 *
 * @param context The canvas context to draw on.
 * @param width The frame's width in pixels.
 * @param height The frame's height in pixels.
 * @param elapsedMs The time since the pattern started, in milliseconds.
 */
export function drawTestPattern(
	context: CanvasRenderingContext2D,
	width: number,
	height: number,
	elapsedMs: number
): void {
	const stripHeight = height * STRIP_HEIGHT_FRACTION
	const stripTop = height - stripHeight
	const barWidth = width / BAR_COLORS.length

	for (const [index, color] of BAR_COLORS.entries()) {
		context.fillStyle = color
		// One pixel of overlap hides the seam that a fractional bar width leaves.
		context.fillRect(index * barWidth, 0, barWidth + 1, stripTop)
	}

	context.fillStyle = STRIP_COLOR
	context.fillRect(0, stripTop, width, stripHeight)

	const progress = (elapsedMs % MARKER_PERIOD_MS) / MARKER_PERIOD_MS
	context.fillStyle = MARKER_COLOR
	context.fillRect(progress * (width - stripHeight), stripTop, stripHeight, stripHeight)

	context.font = `${Math.round(stripHeight * CLOCK_HEIGHT_FRACTION)}px monospace`
	context.textAlign = 'center'
	context.textBaseline = 'middle'
	// Inverted against the white square, so the clock stays readable while the square passes under it.
	context.globalCompositeOperation = 'difference'
	context.fillText(
		`${(elapsedMs / MILLISECONDS_PER_SECOND).toFixed(1)} s`,
		width / 2,
		stripTop + stripHeight / 2
	)
	context.globalCompositeOperation = 'source-over'
}
