import type { PipCamera } from '#lib/pip/context.svelte.js'
import type { Snippet } from 'svelte'

/** One frame taken from a media host, as bytes in their own format. */
export interface MediaFrameCapture {
	binaryData: Uint8Array
	mimeType: string
	/** An image of the capture, for bytes a browser cannot draw, such as a point cloud. The dialog draws it, and `onconfirm` receives it beside the bytes. */
	preview?: MediaFramePreview
}

/** An image the Add to dataset dialog draws in place of the captured bytes. */
export interface MediaFramePreview {
	binaryData: Uint8Array
	mimeType: string
}

/** Where a captured frame came from. */
export interface DatasetCaptureSource {
	/** The part the camera belongs to, which can be a sub-part of the machine the handler was registered for. */
	partID: string
	/** The camera's name, also when a vision service produced the frame. */
	resourceName: string
	methodName: string
}

/** What the host app's dataset form receives about the captured frame. */
export interface DatasetFormProps extends DatasetCaptureSource {
	binaryData: Uint8Array
	mimeType: string
}

/**
 * Turns on the frame's Add to dataset action and its dialog.
 * `form` is the host app's own form. Without it, the dialog shows the preview and Confirm alone.
 */
export interface MediaFrameAddToDataset extends DatasetCaptureSource {
	captureFrame: () => Promise<MediaFrameCapture>
	/** Resolve closes the dialog. Reject keeps it open and shows the error in it. */
	onconfirm: (capture: MediaFrameCapture, source: DatasetCaptureSource) => Promise<void>
	form?: Snippet<[DatasetFormProps]>
}

/**
 * Turns on the frame's Picture-in-picture action through `#lib/pip`.
 * `key` names the stream in the pip context. Without `stream`, pip plays the stream registered
 * under `key`, or opens `camera`'s own feed when none is.
 */
export interface MediaFramePictureInPicture {
	key: string
	camera?: PipCamera
	stream?: () => MediaStream | undefined
}
