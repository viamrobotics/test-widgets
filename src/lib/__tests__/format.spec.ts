import { describe, expect, it } from 'vitest'

import { degreesToRadians, formatNumeric, radiansToDegrees } from '../format'

describe('formatNumeric', () => {
	const testCases = [
		{
			description: 'returns a number with two decimal places',
			input: 12.3456,
			decimal: undefined,
			expected: '12.35',
		},
		{
			description: 'returns a number with four decimal places',
			input: 12.3456,
			decimal: 4,
			expected: '12.3456',
		},
		{
			description: 'returns a number with no decimal places',
			input: 12.3456,
			decimal: 0,
			expected: '12',
		},
	]

	it.each(testCases)('$description', ({ decimal, expected, input }) => {
		expect(formatNumeric(input, decimal)).toEqual(expected)
	})

	it('returns –– when the input is undefined', () => {
		const result = formatNumeric(undefined)

		expect(result).toEqual('––')
	})

	it('returns NaN when the input is NaN', () => {
		const result = formatNumeric(Number.NaN)

		expect(result).toEqual('NaN')
	})

	it('returns +∞ when the input is positive infinity', () => {
		const result = formatNumeric(Number.POSITIVE_INFINITY)

		expect(result).toEqual('+∞')
	})

	it('returns -∞ when the input is negative infinity', () => {
		const result = formatNumeric(Number.NEGATIVE_INFINITY)

		expect(result).toEqual('-∞')
	})
})

describe('angle conversion', () => {
	it('converts 180 degrees to pi radians', () => {
		expect(degreesToRadians(180)).toBeCloseTo(Math.PI, 10)
	})

	it('converts pi radians to 180 degrees', () => {
		expect(radiansToDegrees(Math.PI)).toBeCloseTo(180, 10)
	})
})
