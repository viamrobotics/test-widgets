import { Code, ConnectError } from '@connectrpc/connect'
import type { CameraService } from '@viamrobotics/sdk/dist/gen/component/camera/v1/camera_connect'

import { defineDemoResource, type DemoVideoResolution } from '../demo-resource'
import { scenePoints } from '../media/demo-scene'
import { encodePointCloud, POINT_CLOUD_MIME_TYPE } from '../media/point-cloud'
import { drawTestPattern } from '../media/test-pattern'

const SOURCE_NAME = 'color'
const IMAGE_MIME_TYPE = 'image/jpeg'
const FRAME_RATE = 30

const DEFAULT_RESOLUTION: DemoVideoResolution = { width: 640, height: 480 }

const RESOLUTIONS: readonly DemoVideoResolution[] = [
	DEFAULT_RESOLUTION,
	{ width: 1280, height: 720 },
	{ width: 320, height: 240 },
]

/** A pinhole model of the default size with a horizontal field of view near 60 degrees. */
const INTRINSICS = {
	widthPx: DEFAULT_RESOLUTION.width,
	heightPx: DEFAULT_RESOLUTION.height,
	focalXPx: 554,
	focalYPx: 554,
	centerXPx: DEFAULT_RESOLUTION.width / 2,
	centerYPx: DEFAULT_RESOLUTION.height / 2,
}

const MILLISECONDS_PER_SECOND = 1000
const NANOSECONDS_PER_MILLISECOND = 1_000_000

function createCanvas({ width, height }: DemoVideoResolution): HTMLCanvasElement {
	const canvas = document.createElement('canvas')
	canvas.width = width
	canvas.height = height
	return canvas
}

function drawFrame(canvas: HTMLCanvasElement, elapsedMs: number): void {
	const context = canvas.getContext('2d')
	if (context === null) {
		throw new Error('The demo camera could not get a 2D canvas context')
	}
	drawTestPattern(context, canvas.width, canvas.height, elapsedMs)
}

function encodeJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob((blob) => {
			if (blob === null) {
				reject(new ConnectError('the frame could not be encoded', Code.Internal))
				return
			}
			resolve(blob)
		}, IMAGE_MIME_TYPE)
	})
}

function toTimestamp(epochMs: number) {
	return {
		seconds: BigInt(Math.floor(epochMs / MILLISECONDS_PER_SECOND)),
		nanos: (epochMs % MILLISECONDS_PER_SECOND) * NANOSECONDS_PER_MILLISECOND,
	}
}

function requireKnownSources(names: readonly string[]): void {
	const unknownSourceName = names.find((name) => name !== SOURCE_NAME)
	if (unknownSourceName !== undefined) {
		throw new ConnectError(`no image source named ${unknownSourceName}`, Code.InvalidArgument)
	}
}

/**
 * The demo camera. It serves a moving test pattern as both still images and a live stream, and the
 * demo scene as its point cloud. Canvases are made on first use, since creating the resource must
 * work without a DOM. The frame loop runs only while the stream is open.
 */
export const demoResource = defineDemoResource<typeof CameraService>({
	type: 'component',
	subtype: 'camera',
	service: 'viam.component.camera.v1.CameraService',
	create: () => {
		const startedAt = Date.now()
		let resolution = DEFAULT_RESOLUTION
		let stillCanvas: HTMLCanvasElement | undefined
		let videoCanvas: HTMLCanvasElement | undefined
		let stream: MediaStream | undefined
		let frameRequest: number | undefined

		function renderVideoFrame(): void {
			if (videoCanvas !== undefined) {
				drawFrame(videoCanvas, Date.now() - startedAt)
			}
		}

		function animate(): void {
			renderVideoFrame()
			frameRequest = requestAnimationFrame(animate)
		}

		function close(): void {
			if (frameRequest !== undefined) {
				cancelAnimationFrame(frameRequest)
				frameRequest = undefined
			}
			for (const track of stream?.getTracks() ?? []) {
				track.stop()
			}
			stream = undefined
		}

		function open(): MediaStream {
			close()
			videoCanvas ??= createCanvas(resolution)
			// A canvas needs its context before it can be captured.
			renderVideoFrame()
			stream = videoCanvas.captureStream(FRAME_RATE)
			frameRequest = requestAnimationFrame(animate)
			return stream
		}

		function setResolution(next: DemoVideoResolution | undefined): void {
			resolution = next ?? DEFAULT_RESOLUTION
			if (videoCanvas !== undefined) {
				videoCanvas.width = resolution.width
				videoCanvas.height = resolution.height
				// Resizing clears the canvas, so redraw before the next captured frame.
				renderVideoFrame()
			}
		}

		return {
			handlers: {
				getImages: async ({ filterSourceNames }) => {
					requireKnownSources(filterSourceNames)
					stillCanvas ??= createCanvas(DEFAULT_RESOLUTION)
					const capturedAt = Date.now()
					drawFrame(stillCanvas, capturedAt - startedAt)
					const blob = await encodeJpeg(stillCanvas)
					return {
						images: [
							{
								sourceName: SOURCE_NAME,
								mimeType: IMAGE_MIME_TYPE,
								image: new Uint8Array(await blob.arrayBuffer()),
							},
						],
						responseMetadata: { capturedAt: toTimestamp(capturedAt) },
					}
				},
				getPointCloud: () => ({
					mimeType: POINT_CLOUD_MIME_TYPE,
					pointCloud: encodePointCloud(scenePoints()),
				}),
				getProperties: () => ({
					supportsPcd: true,
					intrinsicParameters: INTRINSICS,
					mimeTypes: [IMAGE_MIME_TYPE, POINT_CLOUD_MIME_TYPE],
					frameRate: FRAME_RATE,
				}),
			},
			videoSource: { resolutions: RESOLUTIONS, open, close, setResolution },
			dispose: close,
		}
	},
})
