import { describe, expect, it } from 'vitest'

import { flattenAttributes } from '../flatten-attributes'

describe('flattenAttributes', () => {
	it('flattens nested objects to dotted keys', () => {
		expect(flattenAttributes({ a: 1, b: { c: 'x', d: { e: true } }, f: null })).toEqual({
			a: 1,
			'b.c': 'x',
			'b.d.e': true,
			f: null,
		})
	})

	it('returns an empty record for empty input', () => {
		expect(flattenAttributes({})).toEqual({})
	})

	it('keeps an empty nested object under its key', () => {
		expect(flattenAttributes({ a: {} })).toEqual({ a: {} })
	})

	it('keeps an empty object nested two levels down under its dotted key', () => {
		expect(flattenAttributes({ a: { b: { c: {} } }, d: 1 })).toEqual({ 'a.b.c': {}, d: 1 })
	})

	it('keeps arrays whole as one value', () => {
		expect(flattenAttributes({ a: { list: [1, { b: 2 }] } })).toEqual({
			'a.list': [1, { b: 2 }],
		})
	})

	it('keeps both values when a dotted key and a nested path collide, the later one as a numbered field', () => {
		expect(flattenAttributes({ 'a.b': 1, a: { b: 2 } })).toEqual({ 'a.b': 1, 'a.b (2)': 2 })
		expect(flattenAttributes({ a: { b: 1 }, 'a.b': 2 })).toEqual({ 'a.b': 1, 'a.b (2)': 2 })
	})

	it('numbers each further collision in turn', () => {
		expect(flattenAttributes({ 'a.b': 1, a: { b: 2 }, 'a.b (2)': 3 })).toEqual({
			'a.b': 1,
			'a.b (2)': 2,
			'a.b (2) (2)': 3,
		})
	})

	it('does not number a path that only shares a prefix', () => {
		expect(flattenAttributes({ 'a.b': 1, a: { b: 2, c: 3 } })).toEqual({
			'a.b': 1,
			'a.b (2)': 2,
			'a.c': 3,
		})
	})
})
