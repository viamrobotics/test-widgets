import { describe, expect, it } from 'vitest'

import { compareAlphaNum, sortObjectKeys } from '../sort'

describe('compareAlphaNum', () => {
	it('orders numeric runs by value', () => {
		expect(['10b', '2a', '1a'].toSorted(compareAlphaNum)).toEqual(['1a', '2a', '10b'])
	})
})

describe('sortObjectKeys', () => {
	const testCases = [
		{
			description: 'sorts keys of a flat object',
			input: { '2a': 2, '10b': 10, '1a': 1 },
			expected: { '1a': 1, '2a': 2, '10b': 10 },
		},
		{
			description: 'sorts keys of a nested object',
			input: { bb: { '2a': 2, '10b': 10 }, aa: { '1a': 1 } },
			expected: { aa: { '1a': 1 }, bb: { '2a': 2, '10b': 10 } },
		},
		{
			description: 'sorts keys of objects within an array',
			input: {
				array: [
					{ '10b': 10, '2a': 2 },
					{ bb: 2, aa: 1 },
				],
			},
			expected: {
				array: [
					{ '2a': 2, '10b': 10 },
					{ aa: 1, bb: 2 },
				],
			},
		},
		{
			description: 'passes arrays of primitives through unchanged',
			input: { list: [3, 1, 2], names: ['b', 'a'] },
			expected: { list: [3, 1, 2], names: ['b', 'a'] },
		},
		{
			description: 'passes nested arrays through unchanged',
			input: {
				grid: [
					[2, 1],
					[4, 3],
				],
			},
			expected: {
				grid: [
					[2, 1],
					[4, 3],
				],
			},
		},
		{
			description: 'noops an empty object',
			input: {},
			expected: {},
		},
		{
			description: 'noops a sorted object',
			input: { aa: 1, bb: 2 },
			expected: { aa: 1, bb: 2 },
		},
		{
			description: 'sorts object with custom compareFn',
			input: { aa: [{ ee: 3, bb: 2, cc: 1 }], cc: 1, bb: 2 },
			expected: { cc: 1, bb: 2, aa: [{ ee: 3, cc: 1, bb: 2 }] },
			compareFn: (a: string, b: string) => compareAlphaNum(b, a),
		},
	]

	it.each(testCases)('$description', ({ expected, input, compareFn }) => {
		expect(JSON.stringify(sortObjectKeys(input, compareFn))).toEqual(JSON.stringify(expected))
	})

	it('returns a new object and leaves the input unmutated', () => {
		const input = { bb: { '2a': 2, '1a': 1 }, aa: 1 }
		const result = sortObjectKeys(input)

		expect(result, 'result identity').not.toBe(input)
		expect(Object.keys(input), 'input keys').toEqual(['bb', 'aa'])
		expect(Object.keys(input.bb), 'nested input keys').toEqual(['2a', '1a'])
	})
})
