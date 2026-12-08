import { render } from '@testing-library/svelte'
import { SvelteMap } from 'svelte/reactivity'
import { describe, expect, it } from 'vitest'

import { createDetectionContext } from '../context.svelte.ts'
import Legend from '../Legend.svelte'
import { detection } from './fixtures/detections.ts'

describe('createDetectionContext', () => {
	it('adds a unique id to each detection', () => {
		const context = createDetectionContext(() => [{ ...detection }, { ...detection }])

		const [detection1, detection2] = context.current
		expect(detection1?.id).not.toBe('')
		expect(detection2?.id).not.toBe('')
		expect(detection1?.id).not.toBe(detection2?.id)
	})

	it('adds the same color to detections with the same label', () => {
		const context = createDetectionContext(() => [detection, detection])

		const [detection1, detection2] = context.current
		expect(detection1?.color).toBe(detection2?.color)
	})

	it('adds a different color to detections with different labels', () => {
		const context = createDetectionContext(() => [
			detection,
			{ ...detection, className: 'Matsutake' },
		])

		const [detection1, detection2] = context.current
		expect(detection1?.color, 'Wagyu').toBe('#965635')
		expect(detection2?.color, 'Matsutake').toBe('#52B4E6')
	})

	it.each([
		{ confidence: 0.924, percent: 92 },
		{ confidence: 0.926, percent: 93 },
		{ confidence: 1, percent: 100 },
		{ confidence: 0, percent: 0 },
	])('turns a confidence of $confidence into $percent', ({ confidence, percent }) => {
		const context = createDetectionContext(() => [{ ...detection, confidence }])

		expect(context.current[0]?.confidence).toBe(percent)
	})

	it('categorizes detections based on label', () => {
		const context = createDetectionContext(() => [
			detection,
			{ ...detection, className: 'Matsutake' },
		])

		const [detection1, detection2] = context.current
		const { Wagyu, Matsutake } = context.byLabel

		expect(detection1?.id).toBe(Wagyu?.detections[0]?.id)
		expect(detection2?.id).toBe(Matsutake?.detections[0]?.id)

		expect(detection1?.color).toBe(Wagyu?.color)
		expect(detection2?.color).toBe(Matsutake?.color)
	})

	it('leaves a selected detection matching none after the detections are read again', () => {
		const source = new SvelteMap([['first', { ...detection }]])
		const context = createDetectionContext(() => [...source.values()])
		const selectedId = context.current[0]?.id ?? null
		context.selected = selectedId
		expect(
			context.current.map((item) => item.id),
			'before the refetch'
		).toEqual([selectedId])

		source.set('first', { ...detection })

		expect(context.selected, 'selected after the refetch').toBe(selectedId)
		expect(
			context.current.map((item) => item.id),
			'ids after the refetch'
		).not.toContain(selectedId)
	})
})

describe('useDetections', () => {
	it('names the part when no Vision image provides detections', () => {
		expect(() =>
			render(Legend, {
				props: { classificationsSupported: false, detectionsSupported: true },
			})
		).toThrow('Legend must be rendered inside a Vision Image.')
	})
})
