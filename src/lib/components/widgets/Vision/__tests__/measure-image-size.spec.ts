import { describe, expect, it } from 'vitest'

import { measureImageSize } from '../measure-image-size.ts'
import { encodeImage } from './fixtures/encode-image'

async function decodeImage(width: number, height: number) {
	const bytes = await encodeImage(width, height)
	const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'image/png' }))
	try {
		const image = new Image()
		image.src = url
		await image.decode()
		return image
	} finally {
		URL.revokeObjectURL(url)
	}
}

describe('measureImageSize', () => {
	it.each([
		{
			name: 'a landscape image wider than maxWidth shrinks to maxWidth',
			natural: { width: 1800, height: 1200 },
			max: { maxWidth: 768, maxHeight: 1024 },
			expected: { width: 768, height: 512, factor: 0.4267 },
		},
		{
			name: 'a portrait image taller than maxHeight shrinks to maxHeight',
			natural: { width: 1200, height: 1800 },
			max: { maxWidth: 768, maxHeight: 1024 },
			expected: { width: 682.6667, height: 1024, factor: 0.5689 },
		},
		{
			name: 'a landscape image under maxWidth keeps its natural size',
			natural: { width: 400, height: 300 },
			max: { maxWidth: 800, maxHeight: 800 },
			expected: { width: 400, height: 300, factor: 1 },
		},
		{
			name: 'a portrait image under maxHeight keeps its natural size',
			natural: { width: 300, height: 400 },
			max: { maxWidth: 800, maxHeight: 800 },
			expected: { width: 300, height: 400, factor: 1 },
		},
		{
			name: 'a square image is sized by maxWidth, not maxHeight',
			natural: { width: 600, height: 600 },
			max: { maxWidth: 300, maxHeight: 1000 },
			expected: { width: 300, height: 300, factor: 0.5 },
		},
	])('sizes $name', async ({ natural, max, expected }) => {
		const image = await decodeImage(natural.width, natural.height)

		const size = measureImageSize(image, max)

		expect(size.width).toBeCloseTo(expected.width, 3)
		expect(size.height).toBeCloseTo(expected.height, 3)
		expect(size.factor).toBeCloseTo(expected.factor, 3)
	})
})
