import type { Object3D } from 'three'

import { cleanup, render } from '@threlte/test'
import { Detection as DetectionPb } from '@viamrobotics/sdk'
import { afterEach, describe, expect, it } from 'vitest'

import { createDetectionContext, DETECTIONS_CONTEXT_KEY } from '../context.svelte.ts'
import Subject from '../Detection.svelte'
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

const uikitObjects = (root: Object3D) => {
	const found: UikitObject[] = []
	root.traverse((object) => {
		if (isUikitObject(object)) found.push(object)
	})
	return found
}

const drawDetection = (source: DetectionPb, factor?: number) => {
	const context = createDetectionContext(() => [source])
	const [first] = context.current
	if (!first) throw new Error('The context holds no detection')
	const result = render(Subject, {
		context: new Map([[DETECTIONS_CONTEXT_KEY, context]]),
		props: { detection: first, factor },
	})
	const [box] = uikitObjects(result.scene)
	if (!box) throw new Error('The detection drew no box')
	return { ...result, context, box }
}

const readProperties = (object: UikitObject, names: string[]) =>
	Object.fromEntries(names.map((name) => [name, object.properties.value[name]]))

const detectionAt = (xMin: bigint, yMin: bigint) =>
	new DetectionPb({
		xMin,
		yMin,
		xMax: xMin + 10n,
		yMax: yMin + 10n,
		confidence: 0.5,
		className: 'Wagyu',
	})

const labelOf = (scene: Object3D) =>
	uikitObjects(scene).find((object) => typeof object.properties.value.text === 'string')

describe('<Detection>', () => {
	afterEach(() => cleanup())

	it('shows the class name and confidence as the label while hovered', async () => {
		const { scene, box, fireEvent } = drawDetection(detection)
		expect(labelOf(scene), 'a label before the hover').toBeUndefined()

		await fireEvent(box, 'pointerenter')

		expect(labelOf(scene)?.properties.value.text).toBe('Wagyu (50%)')
	})

	it('removes the label when the pointer leaves', async () => {
		const { scene, box, fireEvent } = drawDetection(detection)
		await fireEvent(box, 'pointerenter')

		await fireEvent(box, 'pointerleave')

		expect(labelOf(scene)).toBeUndefined()
	})

	it('selects the detection on a click', async () => {
		const { box, context, fireEvent } = drawDetection(detection)

		await fireEvent(box, 'click')

		expect(context.selected).toBe(context.current[0]?.id)
	})

	it('clears the selection on a second click', async () => {
		const { box, context, fireEvent } = drawDetection(detection)
		await fireEvent(box, 'click')

		await fireEvent(box, 'click')

		expect(context.selected).toBeNull()
	})

	it('places and sizes the box in the pixels the factor scales the detection to', () => {
		const { box } = drawDetection(detection, 3)

		expect(readProperties(box, ['positionLeft', 'positionTop', 'width', 'height'])).toEqual({
			positionLeft: 15,
			positionTop: 15,
			width: 15,
			height: 15,
		})
	})

	it('puts the label above and left of a box away from the top and right edges', async () => {
		const { scene, box, fireEvent } = drawDetection(detectionAt(0n, 100n), 1)
		await fireEvent(box, 'pointerenter')

		const label = labelOf(scene)
		if (!label) throw new Error('The hover drew no label')
		expect(
			readProperties(label, ['positionBottom', 'positionTop', 'positionLeft', 'positionRight'])
		).toEqual({
			positionBottom: '100%',
			positionTop: undefined,
			positionLeft: -2,
			positionRight: undefined,
		})
	})

	it('flips the label below a box near the top edge', async () => {
		const { scene, box, fireEvent } = drawDetection(detectionAt(0n, 5n), 1)
		await fireEvent(box, 'pointerenter')

		const label = labelOf(scene)
		if (!label) throw new Error('The hover drew no label')
		expect(readProperties(label, ['positionBottom', 'positionTop'])).toEqual({
			positionBottom: undefined,
			positionTop: -1,
		})
	})

	it('flips the label to the right edge of a box near the right edge', async () => {
		const { scene, box, fireEvent } = drawDetection(detectionAt(100_000n, 100n), 1)
		await fireEvent(box, 'pointerenter')

		const label = labelOf(scene)
		if (!label) throw new Error('The hover drew no label')
		expect(readProperties(label, ['positionLeft', 'positionRight'])).toEqual({
			positionLeft: undefined,
			positionRight: -2,
		})
	})
})
