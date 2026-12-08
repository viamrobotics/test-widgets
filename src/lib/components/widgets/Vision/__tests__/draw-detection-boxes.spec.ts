import { Detection as DetectionPb } from '@viamrobotics/sdk'
import { describe, expect, it } from 'vitest'

import type { Detection } from '../context.svelte'

import { drawDetectionBoxes } from '../draw-detection-boxes'

const CANVAS_SIZE = 200

const activeColor = '#ff0000'

const grayPixel = { red: 0xaa, green: 0xaa, blue: 0xaa, alpha: 255 }

const redPixel = { red: 255, green: 0, blue: 0, alpha: 255 }

const clearPixel = { red: 0, green: 0, blue: 0, alpha: 0 }

function detection(
	id: string,
	box: [xMin: number, yMin: number, xMax: number, yMax: number]
): Detection {
	const [xMin, yMin, xMax, yMax] = box
	return Object.assign(
		new DetectionPb({
			xMin: BigInt(xMin),
			yMin: BigInt(yMin),
			xMax: BigInt(xMax),
			yMax: BigInt(yMax),
			className: id,
		}),
		{ id, color: activeColor }
	)
}

function draw(
	detections: Detection[],
	{
		factor = 1,
		isActive = () => false,
	}: { factor?: number; isActive?: (d: Detection) => boolean } = {}
) {
	const canvas = document.createElement('canvas')
	canvas.width = CANVAS_SIZE
	canvas.height = CANVAS_SIZE
	const context = canvas.getContext('2d')
	if (context === null) throw new Error('No 2D context to draw the boxes')
	drawDetectionBoxes(context, detections, { isActive, factor })
	return (x: number, y: number) => {
		const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(x, y, 1, 1).data
		return { red, green, blue, alpha }
	}
}

describe('drawDetectionBoxes', () => {
	it('draws a box that is not active in the inactive color', () => {
		const pixel = draw([detection('a', [50, 50, 150, 150])])

		expect(pixel(50, 100)).toEqual(grayPixel)
	})

	it('draws an active box in its own color', () => {
		const pixel = draw([detection('a', [50, 50, 150, 150])], { isActive: () => true })

		expect(pixel(50, 100)).toEqual(redPixel)
	})

	it('colors only the boxes isActive names', () => {
		const pixel = draw([detection('a', [10, 10, 60, 60]), detection('b', [100, 100, 150, 150])], {
			isActive: (candidate) => candidate.id === 'b',
		})

		expect(pixel(10, 30)).toEqual(grayPixel)
		expect(pixel(100, 120)).toEqual(redPixel)
	})

	it('keeps the border inside the box at full scale', () => {
		const pixel = draw([detection('a', [50, 50, 150, 150])])

		expect(pixel(49, 100), 'one pixel outside the box').toEqual(clearPixel)
		expect(pixel(50, 100), 'first border pixel').toEqual(grayPixel)
		expect(pixel(51, 100), 'second border pixel').toEqual(grayPixel)
		expect(pixel(52, 100), 'inside the box').toEqual(clearPixel)
		expect(pixel(148, 100), 'last border pixel on the right').toEqual(grayPixel)
		expect(pixel(150, 100), 'one pixel outside the right edge').toEqual(clearPixel)
	})

	it('widens the border by the inverse of factor so it keeps its on-screen width', () => {
		const pixel = draw([detection('a', [50, 50, 150, 150])], { factor: 0.5 })

		expect(pixel(53, 100), 'fourth border pixel at half scale').toEqual(grayPixel)
		expect(pixel(54, 100), 'inside the box').toEqual(clearPixel)
		expect(pixel(49, 100), 'one pixel outside the box').toEqual(clearPixel)
	})

	it('draws the 2 px border when factor is not positive', () => {
		const pixel = draw([detection('a', [50, 50, 150, 150])], { factor: 0 })

		expect(pixel(51, 100)).toEqual(grayPixel)
		expect(pixel(52, 100)).toEqual(clearPixel)
	})

	it('draws nothing for no detections', () => {
		const pixel = draw([])

		expect(pixel(50, 100)).toEqual(clearPixel)
	})
})
