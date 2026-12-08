import { describe, expect, it } from 'vitest'

import { collectSourceNames } from '../collect-source-names'

describe('collectSourceNames', () => {
	it('returns unique source names from images', () => {
		const images = [{ sourceName: 'color' }, { sourceName: 'depth' }, { sourceName: 'color' }]
		expect(collectSourceNames(images)).toEqual(['color', 'depth'])
	})

	it.each([
		{ name: 'some names are empty', names: ['', 'color', ''], expected: ['color'] },
		{ name: 'every name is empty', names: ['', ''], expected: [] },
	])('filters out empty source names when $name', ({ names, expected }) => {
		const images = names.map((sourceName) => ({ sourceName }))

		expect(collectSourceNames(images)).toEqual(expected)
	})

	it('returns an empty array when there are no images', () => {
		expect(collectSourceNames([])).toEqual([])
	})

	it('preserves the order of first occurrence', () => {
		const images = [
			{ sourceName: 'depth' },
			{ sourceName: 'color' },
			{ sourceName: 'depth' },
			{ sourceName: 'ir' },
		]

		expect(collectSourceNames(images)).toEqual(['depth', 'color', 'ir'])
	})
})
