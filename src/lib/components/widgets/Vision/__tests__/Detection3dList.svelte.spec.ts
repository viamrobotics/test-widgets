import { render, screen, within } from '@testing-library/svelte'
import {
	Detection3D,
	Geometry,
	PoseInFrame,
	RectangularPrism,
	Transform,
	Vector3,
} from '@viamrobotics/sdk'
import { describe, expect, it } from 'vitest'

import Subject from '../Detection3dList.svelte'

const mug = new Detection3D({
	transforms: [
		new Transform({
			referenceFrame: 'mug',
			poseInObserverFrame: new PoseInFrame({ referenceFrame: 'cam-1' }),
			physicalObject: new Geometry({
				label: 'handle',
				geometryType: {
					case: 'box',
					value: new RectangularPrism({ dimsMm: new Vector3({ x: 10, y: 20, z: 30 }) }),
				},
			}),
		}),
		new Transform({ referenceFrame: 'rim' }),
	],
})

const bare = new Detection3D({ transforms: [new Transform()] })

function detectionList() {
	return screen.getByRole('list', { name: '3D detections' })
}

describe('<Detection3dList>', () => {
	it('reads 3D detections as a dash when there are none', () => {
		render(Subject, { detections: [] })

		expect(screen.getByRole('group', { name: '3D detections' })).toHaveTextContent('-')
		expect(screen.queryByRole('list', { name: '3D detections' })).not.toBeInTheDocument()
	})

	it('numbers each detection in its own folder', () => {
		render(Subject, { detections: [mug, bare] })

		expect(
			within(detectionList()).getByRole('button', { name: '3D detection 1' })
		).toBeInTheDocument()

		expect(
			within(detectionList()).getByRole('button', { name: '3D detection 2' })
		).toBeInTheDocument()
	})

	it('names a transform by its frame and shows the frame it is posed in', () => {
		render(Subject, { detections: [mug] })

		expect(screen.getByRole('group', { name: 'mug' })).toHaveTextContent('cam-1')
	})

	it('shows a dash for the frame of a transform that names none', () => {
		render(Subject, { detections: [mug] })

		expect(screen.getByRole('group', { name: 'rim' })).toHaveTextContent('-')
	})

	it('names a transform with no frame by a dash', () => {
		render(Subject, { detections: [bare] })

		expect(screen.getByRole('group', { name: '-' })).toBeInTheDocument()
	})

	it('lists the geometry of a transform that carries a physical object', () => {
		render(Subject, { detections: [mug] })

		expect(screen.getByRole('button', { name: 'handle (box)' })).toBeInTheDocument()
	})

	it('lists no geometry for a transform with no physical object', () => {
		render(Subject, { detections: [bare] })

		expect(screen.queryByRole('button', { name: /\(box\)/u })).not.toBeInTheDocument()
	})
})
