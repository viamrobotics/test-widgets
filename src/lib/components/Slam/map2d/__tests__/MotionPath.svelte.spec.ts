import '../../../../../app.css'

import type { Scene } from 'three'

import { cleanup, render } from '@threlte/test'
import { tick } from 'svelte'
import { Line2 } from 'three/examples/jsm/lines/Line2.js'
import { beforeEach, describe, expect, it } from 'vitest'

import Subject from '../MotionPath.svelte'

const lineIn = (scene: Scene): Line2 | undefined => {
	const found = scene.getObjectByProperty('isLine2', true)
	return found instanceof Line2 ? found : undefined
}

const segmentPositions = (line: Line2 | undefined): number[] => [
	...(line?.geometry.getAttribute('instanceStart').array ?? []),
]

const disposalOf = (line: Line2 | undefined) => {
	const disposal = { happened: false }
	line?.geometry.addEventListener('dispose', () => {
		disposal.happened = true
	})
	return disposal
}

describe('<MotionPath>', () => {
	beforeEach(() => cleanup())

	it('draws the path as one line through its points at z 0', () => {
		const { scene } = render(Subject, { path: new Float32Array([1, 2, 3, 4]) })

		expect(segmentPositions(lineIn(scene))).toEqual([1, 2, 0, 3, 4, 0])
	})

	it('drops a trailing coordinate that has no partner', () => {
		const { scene } = render(Subject, { path: new Float32Array([1, 2, 3, 4, 5]) })

		expect(segmentPositions(lineIn(scene))).toEqual([1, 2, 0, 3, 4, 0])
	})

	it('removes the line and disposes its geometry when the path goes away', async () => {
		const { scene, rerender } = render(Subject, { path: new Float32Array([1, 2, 3, 4]) })
		const disposal = disposalOf(lineIn(scene))

		await rerender({ path: undefined })
		await tick()

		expect(lineIn(scene)).toBeUndefined()
		expect(disposal.happened, 'the removed line kept its GPU buffers').toBe(true)
	})

	it('draws the line in the power wire color', () => {
		const { scene } = render(Subject, { path: new Float32Array([1, 2, 3, 4]) })

		const material = lineIn(scene)?.material
		expect(material?.color.getHexString()).toBe('ff0047')
	})

	it('draws the line at the motion path render order', () => {
		const { scene } = render(Subject, { path: new Float32Array([1, 2, 3, 4]) })

		expect(lineIn(scene)?.renderOrder).toBe(3)
	})

	it('draws no line without a path', () => {
		const { scene } = render(Subject, { path: undefined })

		expect(lineIn(scene)).toBeUndefined()
	})

	it.each([
		{ description: 'an empty path', path: new Float32Array([]) },
		{ description: 'a single point', path: new Float32Array([1, 2]) },
	])('draws no line and keeps rendering for $description', async ({ path }) => {
		const { scene, rerender } = render(Subject, { path })

		expect(lineIn(scene)).toBeUndefined()

		await rerender({ path: new Float32Array([1, 2, 3, 4]) })
		await tick()

		expect(segmentPositions(lineIn(scene))).toEqual([1, 2, 0, 3, 4, 0])
	})

	it('redraws the line when the path changes', async () => {
		const { scene, rerender } = render(Subject, { path: new Float32Array([1, 2, 3, 4]) })

		await rerender({ path: new Float32Array([5, 6, 7, 8]) })
		await tick()

		expect(segmentPositions(lineIn(scene))).toEqual([5, 6, 0, 7, 8, 0])
	})

	it('disposes the geometry a new path replaces', async () => {
		const { scene, rerender } = render(Subject, { path: new Float32Array([1, 2, 3, 4]) })
		const disposal = disposalOf(lineIn(scene))

		await rerender({ path: new Float32Array([5, 6, 7, 8]) })
		await tick()

		expect(disposal.happened, 'the replaced geometry kept its GPU buffers').toBe(true)
	})

	it('disposes the geometry on unmount', async () => {
		const { scene, unmount } = render(Subject, { path: new Float32Array([1, 2, 3, 4]) })
		const disposal = disposalOf(lineIn(scene))

		unmount()
		await tick()

		expect(disposal.happened, 'the unmounted geometry kept its GPU buffers').toBe(true)
	})
})
