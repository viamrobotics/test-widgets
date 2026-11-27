import { describe, expect, it } from 'vitest'

import { getSourceNames } from '../get-source-names'

describe('getSourceNames', () => {
	it('returns unique source names from images', () => {
		const images = [{ sourceName: 'color' }, { sourceName: 'depth' }, { sourceName: 'color' }]
		expect(getSourceNames(images)).toEqual(['color', 'depth'])
	})

	it.each([
		{ name: 'some names are empty', names: ['', 'color', ''], expected: ['color'] },
		{ name: 'every name is empty', names: ['', ''], expected: [] },
	])('filters out empty source names when $name', ({ names, expected }) => {
		const images = names.map((sourceName) => ({ sourceName }))

		expect(getSourceNames(images)).toEqual(expected)
	})

	it('returns an empty array when there are no images', () => {
		expect(getSourceNames([])).toEqual([])
	})

	it('preserves the order of first occurrence', () => {
		const images = [
			{ sourceName: 'depth' },
			{ sourceName: 'color' },
			{ sourceName: 'depth' },
			{ sourceName: 'ir' },
		]
		expect(getSourceNames(images)).toEqual(['depth', 'color', 'ir'])
	})
})
