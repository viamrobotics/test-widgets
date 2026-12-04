import type { Object3D } from 'three'

import { cleanup, render } from '@threlte/test'
import { afterEach, describe, expect, it } from 'vitest'

import { createDetectionContext, DETECTIONS_CONTEXT_KEY } from '../context.svelte.ts'
import Subject from '../Scene.svelte'
import { detection } from './__fixtures__/detections.ts'

interface UikitObject extends Object3D {
	properties: { value: Record<string, unknown> }
}

const isUikitObject = (object: Object3D): object is UikitObject =>
	'properties' in object &&
	typeof object.properties === 'object' &&
	object.properties !== null &&
	'value' in object.properties &&
	typeof object.properties.value === 'object' &&
	object.properties.value !== null

const drawnBoxes = (scene: Object3D) => {
	const boxes: UikitObject[] = []
	scene.traverse((object) => {
		if (isUikitObject(object) && object.properties.value.positionLeft !== undefined) {
			boxes.push(object)
		}
	})
	return boxes
}

describe('<Scene>', () => {
	afterEach(() => cleanup())

	it('draws no bounding box without detections', () => {
		const context = createDetectionContext(() => [])

		const { scene } = render(Subject, {
			context: new Map([[DETECTIONS_CONTEXT_KEY, context]]),
		})

		expect(drawnBoxes(scene)).toHaveLength(0)
	})

	it('draws one bounding box for one detection, placed and sized by the factor', () => {
		const context = createDetectionContext(() => [detection])

		const { scene } = render(Subject, {
			context: new Map([[DETECTIONS_CONTEXT_KEY, context]]),
			props: { factor: 2 },
		})

		const [box, ...rest] = drawnBoxes(scene)
		expect(rest).toHaveLength(0)
		expect(box?.properties.value.positionLeft).toBe(10)
		expect(box?.properties.value.positionTop).toBe(10)
		expect(box?.properties.value.width).toBe(10)
		expect(box?.properties.value.height).toBe(10)
	})
})
