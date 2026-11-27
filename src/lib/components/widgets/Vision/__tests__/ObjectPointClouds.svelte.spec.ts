import '../../../../../app.css'
import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../ObjectPointClouds.svelte'
import {
	hiddenNames,
	objectWithBoxAndSphere,
	objectWithMissingValues,
	sceneNames,
} from './__fixtures__/object-point-clouds.ts'

const SCENE_WIDTH = '160px'
const SCENE_POLL = { timeout: 8000 }

const LABEL = 'GetObjectPointClouds'
const OBJECTS = [objectWithBoxAndSphere, objectWithMissingValues]

const ALL_NAMES = [
	'Object 1 ball',
	'Object 1 crate',
	'Object 1 point cloud',
	'Object 2 bare',
	'Object 2 point cloud',
]

const frame = () => within(screen.getByRole('group', { name: LABEL }))

const viewSelect = () => frame().getByRole('combobox', { name: 'View' })

const pickView = async (name: string) => {
	await userEvent.click(viewSelect())
	await userEvent.click(await screen.findByRole('option', { name }))
}

describe('<ObjectPointClouds>', () => {
	beforeEach(() => {
		document.body.style.width = SCENE_WIDTH
	})

	afterEach(() => {
		document.body.style.width = ''
	})

	it('lists each object with its point count and geometry folders below the scene', () => {
		render(Subject, { props: { objects: OBJECTS, label: LABEL, running: false, onStart: vi.fn() } })

		const list = screen.getByRole('list', { name: 'Objects' })
		expect(within(list).getByRole('group', { name: 'Object 1' }).textContent).toMatch(/4\s*points/u)
		expect(within(list).getByRole('button', { name: 'crate (box)' })).toBeInTheDocument()
		expect(within(list).getByRole('button', { name: 'bare (box)' })).toBeInTheDocument()
		expect(within(list).queryByRole('button', { name: /^Preview/u })).not.toBeInTheDocument()
	})

	it('warns when the objects are reported in different frames', () => {
		render(Subject, { props: { objects: OBJECTS, label: LABEL, running: false, onStart: vi.fn() } })

		expect(
			screen.getByText('Objects are in different frames and are drawn at one origin.')
		).toBeInTheDocument()
	})

	it('does not warn when the objects share one frame', () => {
		render(Subject, {
			props: { objects: [objectWithBoxAndSphere], label: LABEL, running: false, onStart: vi.fn() },
		})

		expect(screen.queryByText(/different frames/u)).not.toBeInTheDocument()
	})

	it("draws every object's cloud and geometries in one scene", async () => {
		const { baseElement } = render(Subject, { props: { objects: OBJECTS, label: LABEL } })

		await vi.waitFor(() => expect(sceneNames()).toEqual(ALL_NAMES), SCENE_POLL)
		expect(hiddenNames()).toEqual([])
		expect(baseElement.querySelectorAll('canvas')).toHaveLength(1)
	})

	it('hides the other objects when one is picked in View', async () => {
		render(Subject, { props: { objects: OBJECTS, label: LABEL } })
		await vi.waitFor(() => expect(sceneNames()).toEqual(ALL_NAMES), SCENE_POLL)

		await pickView('Object 2')

		await vi.waitFor(() =>
			expect(hiddenNames()).toEqual(['Object 1 ball', 'Object 1 crate', 'Object 1 point cloud'])
		)
	})

	it("draws the camera's cloud behind the objects", async () => {
		render(Subject, {
			props: { objects: OBJECTS, backdrop: objectWithBoxAndSphere.pointCloud, label: LABEL },
		})

		await vi.waitFor(
			() => expect(sceneNames()).toEqual(['Camera point cloud', ...ALL_NAMES]),
			SCENE_POLL
		)
		expect(hiddenNames()).toEqual([])
	})

	it("hides the camera's cloud while one object is in focus", async () => {
		render(Subject, {
			props: { objects: OBJECTS, backdrop: objectWithBoxAndSphere.pointCloud, label: LABEL },
		})
		await vi.waitFor(
			() => expect(sceneNames()).toEqual(['Camera point cloud', ...ALL_NAMES]),
			SCENE_POLL
		)

		await pickView('Object 1')

		await vi.waitFor(() =>
			expect(hiddenNames()).toEqual(['Camera point cloud', 'Object 2 bare', 'Object 2 point cloud'])
		)
	})

	it('drops the View back to All objects when a refetch returns fewer objects than the one in focus', async () => {
		const props = { label: LABEL, running: false, onStart: vi.fn() }
		const { rerender } = render(Subject, { props: { ...props, objects: OBJECTS } })
		await pickView('Object 2')
		expect(viewSelect()).toHaveTextContent('Object 2')

		await rerender({ objects: [objectWithBoxAndSphere] })

		expect(viewSelect()).toHaveTextContent('All objects')
	})

	it('keeps the point size and up axis the user chose across a stop and a restart', async () => {
		const props = { objects: OBJECTS, label: LABEL, onStart: vi.fn() }
		const { rerender } = render(Subject, { props: { ...props, running: true } })
		const sizeInput = await screen.findByRole('spinbutton', { name: /point size/iu })
		await userEvent.clear(sizeInput)
		await userEvent.type(sizeInput, '0.5')
		await userEvent.tab()
		await userEvent.click(screen.getByRole('combobox', { name: 'Up axis' }))
		await userEvent.click(await screen.findByRole('option', { name: '-y' }))

		await rerender({ running: false })
		expect(screen.queryByRole('spinbutton', { name: /point size/iu })).not.toBeInTheDocument()
		await rerender({ running: true })

		expect(await screen.findByRole('spinbutton', { name: /point size/iu })).toHaveValue(0.5)
		expect(screen.getByRole('combobox', { name: 'Up axis' })).toHaveTextContent('-y')
	})

	it('says the service returned no objects, with no scene and no View select', () => {
		const { baseElement } = render(Subject, { props: { objects: [], label: LABEL } })

		expect(screen.getByText('The service returned no objects.')).toBeInTheDocument()
		expect(screen.queryByRole('combobox', { name: 'View' })).not.toBeInTheDocument()
		expect(baseElement.querySelector('canvas')).toBeNull()
	})

	it('shows the splash and draws no scene until started', async () => {
		const onStart = vi.fn()
		const { baseElement } = render(Subject, {
			props: {
				objects: OBJECTS,
				label: LABEL,
				running: false,
				onStart,
				startLabel: 'Start object point clouds',
			},
		})

		expect(baseElement.querySelector('canvas')).toBeNull()
		await userEvent.click(screen.getByRole('button', { name: 'Start object point clouds' }))

		expect(onStart).toHaveBeenCalledOnce()
	})
})
