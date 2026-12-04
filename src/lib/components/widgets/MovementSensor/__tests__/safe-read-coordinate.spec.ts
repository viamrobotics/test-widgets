import { describe, expect, it } from 'vitest'

import { safeReadCoordinate, safeReadLatitude } from '../safe-read-coordinate.ts'

describe('safeReadCoordinate', () => {
	it('returns a number when passed a number', () => {
		const result = safeReadCoordinate(123)

		expect(result).toEqual(123)
	})

	it('returns 0 when passed 0', () => {
		const result = safeReadCoordinate(0)

		expect(result).toEqual(0)
	})

	it('returns undefined when passed undefined', () => {
		const result = safeReadCoordinate(undefined)

		expect(result).toEqual(undefined)
	})

	it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
		'returns undefined when passed %s',
		(value) => {
			expect(safeReadCoordinate(value)).toEqual(undefined)
		}
	)

	it('keeps a longitude past 180, which the map wraps', () => {
		expect(safeReadCoordinate(190)).toEqual(190)
	})
})

describe('safeReadLatitude', () => {
	it.each([40.5, 90, -90])('returns %s, a latitude inside -90 to 90 with its edges', (latitude) => {
		expect(safeReadLatitude(latitude)).toEqual(latitude)
	})

	it('returns 0 when passed 0', () => {
		expect(safeReadLatitude(0)).toEqual(0)
	})

	it.each([91, -90.0001])('returns undefined for the latitude %s outside -90 to 90', (latitude) => {
		expect(safeReadLatitude(latitude)).toEqual(undefined)
	})

	it('returns undefined for a NaN latitude, delegating to the coordinate check', () => {
		expect(safeReadLatitude(Number.NaN)).toEqual(undefined)
	})
})
