import { describe, expect, it } from 'vitest'

import { readValidRpm } from '../read-valid-rpm'

describe('readValidRpm', () => {
	it.each([0, 45, 0.25])('returns %s when no limit is configured', (rpm) => {
		expect(readValidRpm(rpm, undefined)).toBe(rpm)
	})

	it('returns an RPM equal to the limit', () => {
		expect(readValidRpm(100, 100)).toBe(100)
	})

	it('returns an RPM under the limit', () => {
		expect(readValidRpm(99, 100)).toBe(99)
	})

	it('returns nothing for an RPM over the limit instead of clamping it', () => {
		expect(readValidRpm(101, 100)).toBeUndefined()
	})

	it.each([undefined, -1, Number.NaN, Number.POSITIVE_INFINITY])(
		'returns nothing for an RPM of %s',
		(rpm) => {
			expect(readValidRpm(rpm, undefined)).toBeUndefined()
		}
	)

	it.each([0, -5, Number.NaN])('ignores a configured limit of %s', (maxRpm) => {
		expect(readValidRpm(500, maxRpm)).toBe(500)
	})
})
