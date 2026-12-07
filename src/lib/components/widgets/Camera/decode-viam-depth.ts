import type { PixelSize } from '#lib/components/pixel-size.js'

/** MIME type used by Viam's custom 16-bit depth format. */
export const VIAM_DEPTH_MIME_TYPE = 'image/vnd.viam.dep'

const HEADER_BYTES = 24

interface DecodedDepth extends PixelSize {
	pixels: Uint8ClampedArray
}

// Hue sweep used by RDK's ToPrettyPicture: near = warm (~30°), far = cool (~230°).
const HUE_NEAR = 30

const HUE_FAR = 230

/**
 * Decode the Viam depth format (`image/vnd.viam.dep`) and return a colorized
 * visualization (warm = near, cool = far), matching the hue sweep that RDK's
 * `DepthMap.ToPrettyPicture` produces. Pixels with depth 0 are rendered as
 * opaque black to match RDK. The wire format is:
 *
 * - bytes 0–8: magic `DEPTHMAP` (big-endian)
 * - bytes 8–16: width (big-endian uint64)
 * - bytes 16–24: height (big-endian uint64)
 * - bytes 24–end: depth values as big-endian uint16, row-major
 *
 * The browser cannot decode this MIME type natively, so depth frames must be
 * rendered to a canvas ourselves. References:
 *
 * - Reader: https://github.com/viamrobotics/rdk/blob/main/rimage/depth_map_raw.go (readDepthMapViam)
 * - Format registration: https://github.com/viamrobotics/rdk/blob/main/rimage/image_file.go
 * - Visualization (`DepthMap.ToPrettyPicture`):
 *   https://github.com/viamrobotics/rdk/blob/main/rimage/depth_map.go
 * - Python equivalent (`ViamImage.bytes_to_depth_array`):
 *   https://github.com/viamrobotics/viam-python-sdk/blob/main/src/viam/media/video.py
 *
 * Returns undefined if the buffer is too short to be a valid depth image.
 */
export function decodeViamDepth(bytes: Uint8Array): DecodedDepth | undefined {
	if (bytes.length < HEADER_BYTES) {
		return undefined
	}

	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

	// Verify the 8-byte "DEPTHMAP" magic (0x4445505448_4d4150).
	const magic = view.getBigUint64(0, false)
	if (magic !== 0x4445505448_4d4150n) {
		return undefined
	}

	const width = Number(view.getBigUint64(8, false))
	const height = Number(view.getBigUint64(16, false))
	const pixelCount = width * height

	if (bytes.length < HEADER_BYTES + pixelCount * 2) {
		return undefined
	}

	let min = Number.POSITIVE_INFINITY
	let max = 0
	for (let i = 0; i < pixelCount; i++) {
		const depth = view.getUint16(HEADER_BYTES + i * 2, false)
		if (depth === 0) continue
		if (depth < min) min = depth
		if (depth > max) max = depth
	}

	const span = Number.isFinite(min) ? Math.max(1, max - min) : 1
	const base = Number.isFinite(min) ? min : 0
	const hueSpan = HUE_FAR - HUE_NEAR

	const pixels = new Uint8ClampedArray(pixelCount * 4)
	for (let i = 0; i < pixelCount; i++) {
		const depth = view.getUint16(HEADER_BYTES + i * 2, false)
		const idx = i * 4
		pixels[idx + 3] = 255
		if (depth === 0) {
			// An unmeasured pixel stays black, as in RDK.
			continue
		}

		const ratio = (depth - base) / span
		const [r, g, b] = hueToRgb(HUE_NEAR + ratio * hueSpan)
		pixels[idx] = r
		pixels[idx + 1] = g
		pixels[idx + 2] = b
	}

	return { width, height, pixels }
}

/**
 * Decode the Viam depth format and return a PNG `Blob` suitable for display or export,
 * using the same colorization as `decodeViamDepth`.
 *
 * Returns `undefined` if the buffer is too short or a canvas context is unavailable.
 */
export function encodeViamDepthBlob(bytes: Uint8Array): Promise<Blob | undefined> {
	const decoded = decodeViamDepth(bytes)
	if (!decoded) return Promise.resolve(undefined)

	const offscreen = document.createElement('canvas')
	offscreen.width = decoded.width
	offscreen.height = decoded.height
	const ctx = offscreen.getContext('2d')
	if (!ctx) return Promise.resolve(undefined)

	const imageData = ctx.createImageData(decoded.width, decoded.height)
	imageData.data.set(decoded.pixels)
	ctx.putImageData(imageData, 0, 0)

	return new Promise<Blob | undefined>((resolve) => {
		offscreen.toBlob((blob) => resolve(blob ?? undefined), 'image/png')
	})
}

function hueToRgb(hue: number): [red: number, green: number, blue: number] {
	const sector = hue / 60
	const x = Math.round((1 - Math.abs((sector % 2) - 1)) * 255)
	if (sector < 1) return [255, x, 0]
	if (sector < 2) return [x, 255, 0]
	if (sector < 3) return [0, 255, x]
	if (sector < 4) return [0, x, 255]
	if (sector < 5) return [x, 0, 255]
	return [255, 0, x]
}
