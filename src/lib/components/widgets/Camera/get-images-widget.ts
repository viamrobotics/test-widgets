/** One returned image, with the preview URL the widget owns and revokes. */
export interface ImageFrame {
	sourceName: string
	mimeType: string
	bytes: Uint8Array
	previewUrl: string | undefined
	capturedAt: string
}
