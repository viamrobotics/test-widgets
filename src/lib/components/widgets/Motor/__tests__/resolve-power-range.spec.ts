import { describe, expect, it } from 'vitest'

import { resolvePowerRange } from '../resolve-power-range'

describe('resolvePowerRange', () => {
	it.each([
		{ name: 'both absent', min: undefined, max: undefined, range: { min: 0, max: 1 } },
		{ name: 'only min given', min: 0.2, max: undefined, range: { min: 0.2, max: 1 } },
		{ name: 'only max given', min: undefined, max: 0.7, range: { min: 0, max: 0.7 } },
		{ name: 'a pair inside 0 to 1', min: 0.3, max: 0.6, range: { min: 0.3, max: 0.6 } },
		{ name: 'the full pair', min: 0, max: 1, range: { min: 0, max: 1 } },
	])('uses the configured range for $name', ({ min, max, range }) => {
		expect(resolvePowerRange(min, max)).toEqual(range)
	})

	it.each([
		{ name: 'min equal to max', min: 0.5, max: 0.5 },
		{ name: 'min above max', min: 0.8, max: 0.4 },
		{ name: 'max above 1', min: 0.2, max: 1.5 },
		{ name: 'negative min', min: -0.1, max: 0.9 },
		{ name: 'min not finite', min: Number.NaN, max: 0.9 },
		{ name: 'max not finite', min: 0.1, max: Number.POSITIVE_INFINITY },
		{ name: 'absent min with max of 0', min: undefined, max: 0 },
	])('falls back to the full range for $name', ({ min, max }) => {
		expect(resolvePowerRange(min, max)).toEqual({ min: 0, max: 1 })
	})
})
