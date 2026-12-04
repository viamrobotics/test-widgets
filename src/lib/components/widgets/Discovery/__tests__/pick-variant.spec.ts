import { describe, expect, it } from 'vitest'

import type { DiscoveredResource } from '../group-discoveries'

import { pickVariant } from '../pick-variant'
import { makeConfig, webcamModes } from './__fixtures__/discoveries-config'

const resourceOf = (...variants: DiscoveredResource['variants']): DiscoveredResource => ({
	name: 'x',
	api: 'a',
	model: 'm',
	variants,
})

describe('pickVariant', () => {
	const webcam = resourceOf(...webcamModes)

	it.each([
		{
			case: 'picking 1280 from variant 0 keeps no height, so the first 1280 variant with most kept values wins',
			current: 0,
			key: 'width_px',
			value: 1280,
			expected: 1,
		},
		{
			case: 'picking 30 fps from variant 4 keeps width and height at variant 0',
			current: 4,
			key: 'frame_rate',
			value: 30,
			expected: 0,
		},
		{
			case: 'picking 640 from variant 3 keeps frame rate 60 only at variant 4',
			current: 3,
			key: 'width_px',
			value: 640,
			expected: 4,
		},
	])('keeps the most other picks: $case', (row) => {
		expect(pickVariant(webcam, row.current, row.key, row.value)).toBe(row.expected)
	})

	it('prefers the first of equally good variants', () => {
		const resource = resourceOf(
			makeConfig('x-0', 'a', 'm', { p: 1, q: 1 }),
			makeConfig('x-1', 'a', 'm', { p: 2, q: 1 }),
			makeConfig('x-2', 'a', 'm', { p: 2, q: 1 })
		)

		expect(pickVariant(resource, 0, 'p', 2)).toBe(1)
	})

	it('counts an equal array value as kept', () => {
		const resource = resourceOf(
			makeConfig('x-0', 'a', 'm', { mode: 1, tags: ['a', 'b'] }),
			makeConfig('x-1', 'a', 'm', { mode: 2, tags: ['c'] }),
			makeConfig('x-2', 'a', 'm', { mode: 2, tags: ['a', 'b'] })
		)

		expect(pickVariant(resource, 0, 'mode', 2)).toBe(2)
	})

	it('matches a picked array value by deep equality', () => {
		const resource = resourceOf(
			makeConfig('x-0', 'a', 'm', { tags: ['a'] }),
			makeConfig('x-1', 'a', 'm', { tags: ['b', 'c'] })
		)

		expect(pickVariant(resource, 0, 'tags', ['b', 'c'])).toBe(1)
	})

	it('picks through a nested dotted key and keeps the other nested values', () => {
		const resource = resourceOf(
			makeConfig('x-0', 'a', 'm', { cfg: { mode: 1, size: 1 } }),
			makeConfig('x-1', 'a', 'm', { cfg: { mode: 2, size: 2 } }),
			makeConfig('x-2', 'a', 'm', { cfg: { mode: 2, size: 1 } })
		)

		expect(pickVariant(resource, 0, 'cfg.mode', 2)).toBe(2)
	})

	it('lands on the first variant that holds the pick when current is outside the list', () => {
		const resource = resourceOf(
			makeConfig('x-0', 'a', 'm', { p: 1 }),
			makeConfig('x-1', 'a', 'm', { p: 2 }),
			makeConfig('x-2', 'a', 'm', { p: 2 })
		)

		expect(pickVariant(resource, 9, 'p', 2)).toBe(1)
	})

	it('keeps an outside current when no variant holds the pick', () => {
		const resource = resourceOf(makeConfig('x-0', 'a', 'm', { p: 1 }))

		expect(pickVariant(resource, 9, 'p', 2)).toBe(9)
	})

	describe('picking absent', () => {
		const resource = resourceOf(
			makeConfig('x-0', 'a', 'm', { p: 1, q: 1 }),
			makeConfig('x-1', 'a', 'm', { q: 2 }),
			makeConfig('x-2', 'a', 'm', { q: 1 })
		)

		it('lands on the variant that lacks the field and keeps the most other values', () => {
			expect(pickVariant(resource, 0, 'p', undefined)).toBe(2)
		})

		it('lands back on a variant that holds a value after the field was absent', () => {
			expect(pickVariant(resource, 2, 'p', 1)).toBe(0)
		})

		it('stays when every variant holds the field', () => {
			expect(pickVariant(webcam, 1, 'width_px', undefined)).toBe(1)
		})
	})
})
