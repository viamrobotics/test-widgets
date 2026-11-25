import { describe, expect, it } from 'vitest'

import { resolveMaxRpm } from '../resolve-max-rpm'

describe('resolveMaxRpm', () => {
	it.each([1, 120, 0.5])('returns a configured limit of %s unchanged', (maxRpm) => {
		expect(resolveMaxRpm(maxRpm)).toBe(maxRpm)
	})

	it.each([undefined, 0, -10, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
		'returns no limit for a configured value of %s',
		(maxRpm) => {
			expect(resolveMaxRpm(maxRpm)).toBeUndefined()
		}
	)
})
