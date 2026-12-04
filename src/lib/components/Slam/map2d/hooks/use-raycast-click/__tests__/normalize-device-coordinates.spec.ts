import { Vector2 } from 'three'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { normalizeDeviceCoordinates } from '../normalize-device-coordinates'

describe('normalizeDeviceCoordinates', () => {
	let element: HTMLDivElement

	beforeEach(() => {
		element = document.createElement('div')
		element.style.position = 'fixed'
		element.style.left = '50px'
		element.style.top = '100px'
		element.style.width = '100px'
		element.style.height = '100px'
		document.body.append(element)
	})

	afterEach(() => {
		element.remove()
	})

	it.each([
		{ corner: 'top left', clientX: 51, clientY: 101, x: -0.98, y: 0.98 },
		{ corner: 'top right', clientX: 149, clientY: 101, x: 0.98, y: 0.98 },
		{ corner: 'bottom left', clientX: 51, clientY: 199, x: -0.98, y: -0.98 },
		{ corner: 'bottom right', clientX: 149, clientY: 199, x: 0.98, y: -0.98 },
	])(
		'puts a pointer near the $corner of an offset element at ($x, $y)',
		({ clientX, clientY, x, y }) => {
			const target = new Vector2()

			normalizeDeviceCoordinates(element, clientX, clientY, target)

			expect(target.x).toBeCloseTo(x, 5)
			expect(target.y).toBeCloseTo(y, 5)
		}
	)

	it.each([
		{ shape: 'no width', width: '0px', height: '100px' },
		{ shape: 'no height', width: '100px', height: '0px' },
	])('throws for an element with $shape', ({ width, height }) => {
		element.style.width = width
		element.style.height = height

		expect(() => {
			normalizeDeviceCoordinates(element, 60, 110, new Vector2())
		}).toThrow('normalizeDeviceCoordinates cannot operate on a dimensionless element')
	})
})
