import { describe, expect, it } from 'vitest'

import { pixelUnderCursor } from '../pixel-under-cursor'

const SQUARE_BOX = { boxWidth: 400, boxHeight: 400 }
const WIDE_SOURCE = { sourceWidth: 200, sourceHeight: 100 }
const CURSOR = { offsetX: 100, offsetY: 150 }

describe('pixelUnderCursor', () => {
	it.each([
		{
			fit: 'Keep ratio, where the box already has the source ratio',
			input: { ...CURSOR, boxWidth: 400, boxHeight: 200, ...WIDE_SOURCE, objectFit: 'contain' },
			expected: { x: 50, y: 75, fractionX: 0.25, fractionY: 0.75 },
		},
		{
			fit: 'Fit, letterboxed with 100 px bars above and below',
			input: { ...CURSOR, ...SQUARE_BOX, ...WIDE_SOURCE, objectFit: 'contain' },
			expected: { x: 50, y: 25, fractionX: 0.25, fractionY: 0.25 },
		},
		{
			fit: 'Stretch, scaled 2x across and 4x down',
			input: { ...CURSOR, ...SQUARE_BOX, ...WIDE_SOURCE, objectFit: 'fill' },
			expected: { x: 50, y: 37.5, fractionX: 0.25, fractionY: 0.375 },
		},
		{
			fit: 'Crop to fill, scaled 4x with 200 px cut off each side',
			input: { ...CURSOR, ...SQUARE_BOX, ...WIDE_SOURCE, objectFit: 'cover' },
			expected: { x: 75, y: 37.5, fractionX: 0.375, fractionY: 0.375 },
		},
	])('maps the cursor to the source pixel under $fit', ({ input, expected }) => {
		expect(pixelUnderCursor(input)).toEqual(expected)
	})

	it('clamps a cursor over a letterbox bar to the nearest edge of the image', () => {
		const input = { offsetX: 100, offsetY: 50, ...SQUARE_BOX, ...WIDE_SOURCE, objectFit: 'contain' }

		expect(pixelUnderCursor(input)).toEqual({ x: 50, y: 0, fractionX: 0.25, fractionY: 0 })
	})

	it('reads an object-fit the frame never sets as a stretch', () => {
		const input = { ...CURSOR, ...SQUARE_BOX, ...WIDE_SOURCE, objectFit: 'scale-down' }

		expect(pixelUnderCursor(input)).toEqual({ x: 50, y: 37.5, fractionX: 0.25, fractionY: 0.375 })
	})

	it.each([
		{ box: 'a width of 0', boxWidth: 0, boxHeight: 400 },
		{ box: 'a height of 0', boxWidth: 400, boxHeight: 0 },
	])('reports the origin for a box with $box', ({ boxWidth, boxHeight }) => {
		const input = { ...CURSOR, boxWidth, boxHeight, ...WIDE_SOURCE, objectFit: 'contain' }

		expect(pixelUnderCursor(input)).toEqual({ x: 0, y: 0, fractionX: 0, fractionY: 0 })
	})

	it.each([
		{
			fit: 'Keep ratio, at the far corner of the box',
			offset: { offsetX: 400, offsetY: 400 },
			objectFit: 'contain',
			expected: { x: 200, y: 100, fractionX: 1, fractionY: 1 },
		},
		{
			fit: 'Stretch, at the far corner of the box',
			offset: { offsetX: 400, offsetY: 400 },
			objectFit: 'fill',
			expected: { x: 200, y: 100, fractionX: 1, fractionY: 1 },
		},
		{
			fit: 'Fit, past the far corner of the box',
			offset: { offsetX: 900, offsetY: 900 },
			objectFit: 'contain',
			expected: { x: 200, y: 100, fractionX: 1, fractionY: 1 },
		},
		{
			fit: 'Crop to fill, at the far edge of the box, where 50 px of the source is cut off',
			offset: { offsetX: 400, offsetY: 400 },
			objectFit: 'cover',
			expected: { x: 150, y: 100, fractionX: 0.75, fractionY: 1 },
		},
		{
			fit: 'Crop to fill, past the far corner of the box',
			offset: { offsetX: 900, offsetY: 900 },
			objectFit: 'cover',
			expected: { x: 200, y: 100, fractionX: 1, fractionY: 1 },
		},
		{
			fit: 'Crop to fill, past the near corner of the box',
			offset: { offsetX: -900, offsetY: -900 },
			objectFit: 'cover',
			expected: { x: 0, y: 0, fractionX: 0, fractionY: 0 },
		},
	])('clamps the cursor to the source edge under $fit', ({ offset, objectFit, expected }) => {
		const input = { ...offset, ...SQUARE_BOX, ...WIDE_SOURCE, objectFit }

		expect(pixelUnderCursor(input)).toEqual(expected)
	})

	it('reports the origin before the source has a size', () => {
		const input = { ...CURSOR, ...SQUARE_BOX, sourceWidth: 0, sourceHeight: 0, objectFit: 'fill' }

		expect(pixelUnderCursor(input)).toEqual({ x: 0, y: 0, fractionX: 0, fractionY: 0 })
	})
})
