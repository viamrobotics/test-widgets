import { describe, expect, it } from 'vitest'

import { decodeViamDepth, getBlobForViamDepth } from '../decode-viam-depth'

const DEPTH_MAGIC = 0x44_45_50_54_48_4d_41_50n

const encodeDepthFrame = (
	width: number,
	height: number,
	depths: number[],
	magic = DEPTH_MAGIC
): Uint8Array => {
	const bytes = new Uint8Array(24 + depths.length * 2)
	const view = new DataView(bytes.buffer)
	view.setBigUint64(0, magic, false)
	view.setBigUint64(8, BigInt(width), false)
	view.setBigUint64(16, BigInt(height), false)
	for (const [index, depth] of depths.entries()) {
		view.setUint16(24 + index * 2, depth, false)
	}
	return bytes
}

const NEAR_PIXEL = [255, 128, 0, 255]
const FAR_PIXEL = [0, 42, 255, 255]
const BLACK_PIXEL = [0, 0, 0, 255]

describe('decodeViamDepth', () => {
	it('decodes width and height from the header', () => {
		const result = decodeViamDepth(encodeDepthFrame(2, 3, [0, 0, 0, 0, 0, 0]))
		expect(result).toMatchObject({ width: 2, height: 3 })
	})

	it('maps near depths to warm hues and far depths to cool hues', () => {
		const result = decodeViamDepth(encodeDepthFrame(2, 1, [100, 200]))

		expect([...(result?.pixels ?? [])]).toEqual([...NEAR_PIXEL, ...FAR_PIXEL])
	})

	it('ignores a zero depth when ranging the colors', () => {
		const result = decodeViamDepth(encodeDepthFrame(3, 1, [0, 100, 200]))

		expect([...(result?.pixels ?? [])]).toEqual([...BLACK_PIXEL, ...NEAR_PIXEL, ...FAR_PIXEL])
	})

	it('draws every pixel of a frame with one distinct depth as the near color', () => {
		const result = decodeViamDepth(encodeDepthFrame(2, 1, [100, 100]))

		expect([...(result?.pixels ?? [])]).toEqual([...NEAR_PIXEL, ...NEAR_PIXEL])
	})

	it('renders an all-zero frame as entirely opaque black', () => {
		const result = decodeViamDepth(encodeDepthFrame(2, 1, [0, 0]))
		expect([...(result?.pixels ?? [])]).toEqual([...BLACK_PIXEL, ...BLACK_PIXEL])
	})

	it('returns undefined when the buffer is shorter than the header', () => {
		expect(decodeViamDepth(new Uint8Array(10))).toBeUndefined()
	})

	it('returns undefined when the magic is not DEPTHMAP', () => {
		expect(decodeViamDepth(encodeDepthFrame(1, 1, [100], 0n))).toBeUndefined()
	})

	it('returns undefined when the buffer is missing pixel data', () => {
		expect(decodeViamDepth(encodeDepthFrame(2, 2, [100]))).toBeUndefined()
	})
})

describe('getBlobForViamDepth', () => {
	it('returns a PNG as wide and as tall as the frame', async () => {
		const blob = await getBlobForViamDepth(encodeDepthFrame(2, 3, [1, 2, 3, 4, 5, 6]))

		if (!blob) throw new Error('No PNG was returned')
		expect(blob.type).toBe('image/png')
		const image = await createImageBitmap(blob)
		expect([image.width, image.height]).toEqual([2, 3])
	})

	it('returns undefined for bytes that are not a depth frame', async () => {
		expect(await getBlobForViamDepth(new Uint8Array(10))).toBeUndefined()
	})
})
