import { describe, expect, it } from 'vitest'

import { findLongestText } from '../longest-text'

describe('findLongestText', () => {
	it.each([
		{ texts: ['1.00 mm', '-123.46 mm', '20.00 mm'], longest: '-123.46 mm' },
		{ texts: ['1.00 mm', '2.00 mm'], longest: '1.00 mm' },
		{ texts: [], longest: '' },
	])('returns "$longest" for $texts', ({ texts, longest }) => {
		expect(findLongestText(texts)).toBe(longest)
	})
})
