import type { PixelSize } from '#lib/components/pixel-size.js'

/** One presented video frame: the measured frame rate and the frame's own size in pixels. */
export interface VideoFrameInfo extends PixelSize {
	fps: number
}

export interface FrameDraw {
	isCancelled: boolean
	objectUrl?: string
}
