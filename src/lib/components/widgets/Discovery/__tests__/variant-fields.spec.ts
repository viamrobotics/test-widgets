import { describe, expect, it } from 'vitest'

import type { DiscoveredResource } from '../group-discoveries'

import { variantFields } from '../variant-fields'
import { makeConfig, webcamModes } from './__fixtures__/discoveries-config'

const resourceOf = (...variants: DiscoveredResource['variants']): DiscoveredResource => ({
	name: 'x',
	api: 'a',
	model: 'm',
	variants,
})

describe('variantFields', () => {
	const webcam = resourceOf(...webcamModes)

	it('lists every value of every control in first-seen order', () => {
		const fields = variantFields(webcam)
		const byKey = Object.fromEntries(fields.map((field) => [field.key, field]))

		expect(byKey.width_px).toMatchObject({ values: [640, 1280], isControl: true })
		expect(byKey.height_px).toMatchObject({ values: [480, 720], isControl: true })
		expect(byKey.frame_rate).toMatchObject({ values: [30, 60], isControl: true })
	})

	it('marks a value shared by every variant as a readout', () => {
		const field = variantFields(webcam).find((entry) => entry.key === 'video_path')

		expect(field).toEqual({
			key: 'video_path',
			values: ['video0'],
			hasAbsent: false,
			isControl: false,
		})
	})

	it('gives a single-variant resource one readout and no control', () => {
		const fields = variantFields(resourceOf(makeConfig('solo-0', 'a', 'm', { video_path: 'v' })))

		expect(fields).toEqual([
			{ key: 'video_path', values: ['v'], hasAbsent: false, isControl: false },
		])
	})

	it('marks a field some variants lack as a control with an absent option', () => {
		const fields = variantFields(
			resourceOf(
				makeConfig('x-0', 'a', 'm', { mode: 'low', width_px: 1 }),
				makeConfig('x-1', 'a', 'm', { width_px: 1 })
			)
		)

		expect(fields.find((field) => field.key === 'mode')).toEqual({
			key: 'mode',
			values: ['low'],
			hasAbsent: true,
			isControl: true,
		})
		expect(fields.find((field) => field.key === 'width_px')).toMatchObject({
			hasAbsent: false,
			isControl: false,
		})
	})

	it('flattens nested attribute keys into dotted fields', () => {
		const fields = variantFields(
			resourceOf(
				makeConfig('x-0', 'a', 'm', { stream: { width: 1, size: { h: 2 } } }),
				makeConfig('x-1', 'a', 'm', { stream: { width: 2, size: { h: 2 } } })
			)
		)

		expect(fields).toEqual([
			{ key: 'stream.width', values: [1, 2], hasAbsent: false, isControl: true },
			{ key: 'stream.size.h', values: [2], hasAbsent: false, isControl: false },
		])
	})

	it('dedupes array values by deep equality', () => {
		const fields = variantFields(
			resourceOf(
				makeConfig('x-0', 'a', 'm', { tags: ['a', 'b'] }),
				makeConfig('x-1', 'a', 'm', { tags: ['a', 'b'] }),
				makeConfig('x-2', 'a', 'm', { tags: ['c'] })
			)
		)

		expect(fields).toEqual([
			{ key: 'tags', values: [['a', 'b'], ['c']], hasAbsent: false, isControl: true },
		])
	})

	it('treats a variant with no attributes as lacking every field', () => {
		const fields = variantFields(
			resourceOf(makeConfig('x-0', 'a', 'm', { mode: 'low' }), makeConfig('x-1', 'a', 'm'))
		)

		expect(fields).toEqual([{ key: 'mode', values: ['low'], hasAbsent: true, isControl: true }])
	})

	it('lists several values and an absent variant for one field', () => {
		const fields = variantFields(
			resourceOf(
				makeConfig('x-0', 'a', 'm', { mode: 'low' }),
				makeConfig('x-1', 'a', 'm', { mode: 'high' }),
				makeConfig('x-2', 'a', 'm', {})
			)
		)

		expect(fields).toEqual([
			{ key: 'mode', values: ['low', 'high'], hasAbsent: true, isControl: true },
		])
	})
})
