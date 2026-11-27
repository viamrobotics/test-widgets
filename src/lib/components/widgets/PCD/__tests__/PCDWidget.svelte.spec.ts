import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { traits } from '@viamrobotics/visualization'
import { createRawSnippet } from 'svelte'
import { BufferGeometry, type Object3D, Scene, Vector3, type Vector3Tuple } from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { MediaFitState } from '../../../MediaFrame/media-fit.svelte'
import type { MediaFrameCapture } from '../../../MediaFrame/media-frame-capture'

import { CANVAS_FITS } from '../../../MediaFrame/media-fit'
import Subject from '../PCDWidget.svelte'
import { pcd } from './__fixtures__/pcd.ts'

const pipHost = vi.hoisted(() => ({ available: false }))

vi.mock('#lib/pip/context.svelte.js', () => ({
	usePip: () =>
		pipHost.available
			? {
					toggle: async () => {},
					setStream: () => {},
					setRate: () => {},
					error: undefined,
					readyState: 'inactive',
					key: undefined,
				}
			: undefined,
}))

const SCENE_WIDTH = '160px'

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

const observeThreeScenes = () => {
	const scenes: Scene[] = []
	const devtools = new EventTarget()
	devtools.addEventListener('observe', (event) => {
		if (event instanceof CustomEvent && event.detail instanceof Scene) {
			scenes.push(event.detail)
		}
	})
	vi.stubGlobal('__THREE_DEVTOOLS__', devtools)
	return scenes
}

/**
 * Resolves when the next three.js scene is created. The visualizer's webgpu `<Canvas>` creates its
 * scene, and mounts the visualizer's plugins with it, only once `WebGPURenderer.init()` resolves.
 */
const sceneCreated = () => {
	const devtools: unknown = Reflect.get(globalThis, '__THREE_DEVTOOLS__')
	if (!(devtools instanceof EventTarget)) throw new Error('No three.js devtools hook to watch')
	return new Promise<void>((resolve) => {
		const onObserve = (event: Event) => {
			if (!(event instanceof CustomEvent) || !(event.detail instanceof Scene)) return
			devtools.removeEventListener('observe', onObserve)
			resolve()
		}
		devtools.addEventListener('observe', onObserve)
	})
}

interface DrawnCloud extends Object3D {
	size: { value: number }
}

const isDrawnCloud = (object: Object3D): object is DrawnCloud =>
	'size' in object &&
	typeof object.size === 'object' &&
	object.size !== null &&
	'value' in object.size &&
	typeof object.size.value === 'number'

const findDrawnCloud = (scenes: Scene[]) => {
	let found: DrawnCloud | undefined
	for (const scene of scenes) {
		scene.traverse((object) => {
			if (isDrawnCloud(object)) found = object
		})
	}
	return found
}

interface DebugWorld {
	query: (
		trait: typeof traits.Points
	) => { get: (trait: typeof traits.BufferGeometry) => unknown }[]
	onAdd: (trait: typeof traits.Points, callback: () => void) => () => void
	onChange: (trait: typeof traits.PointSampling, callback: () => void) => () => void
}

const isDebugWorld = (value: unknown): value is DebugWorld =>
	typeof value === 'object' &&
	value !== null &&
	'query' in value &&
	'onAdd' in value &&
	'onChange' in value

// The visualizer writes its newest world to `__koota__` for debugging.
const debugWorld = () => {
	const debug: unknown = Reflect.get(globalThis, '__koota__')
	const world: unknown =
		typeof debug === 'object' && debug !== null ? Reflect.get(debug, 'world') : undefined
	return isDebugWorld(world) ? world : undefined
}

const heldPointCount = () => {
	const geometry = debugWorld()?.query(traits.Points)[0]?.get(traits.BufferGeometry)
	return geometry instanceof BufferGeometry ? geometry.getAttribute('position').count : undefined
}

/**
 * Resolves when the mounted visualizer's world spawns the cloud's entity. `PointCloudView` mounts
 * with the scene and spawns the entity once the worker has parsed the bytes. Its drawn object mounts
 * a flush later.
 */
const cloudSpawned = () => {
	const world = debugWorld()
	if (!world) throw new Error('No visualizer world to watch for the cloud')
	return new Promise<void>((resolve) => {
		if (world.query(traits.Points).length > 0) {
			resolve()
			return
		}
		const unsubscribe = world.onAdd(traits.Points, () => {
			unsubscribe()
			resolve()
		})
	})
}

/**
 * Resolves when the mounted visualizer's world next writes a parse into the spawned cloud. Each
 * write starts by setting the cloud's `PointSampling`, and the new geometry lands in the same task.
 */
const cloudRewritten = () => {
	const world = debugWorld()
	if (!world) throw new Error('No visualizer world to watch for the cloud')
	return new Promise<void>((resolve) => {
		const unsubscribe = world.onChange(traits.PointSampling, () => {
			unsubscribe()
			resolve()
		})
	})
}

/**
 * Resolves once a scene capture has encoded its PNG, the capture's last step before the frame
 * previews or saves it. The capture draws the scene first, so this also waits out that render.
 */
const captureEncoded = () => {
	const encode = OffscreenCanvas.prototype.convertToBlob
	return new Promise<void>((resolve) => {
		vi.spyOn(OffscreenCanvas.prototype, 'convertToBlob').mockImplementation(async function (
			this: OffscreenCanvas,
			options?: ImageEncodeOptions
		) {
			const blob = await encode.call(this, options)
			resolve()
			return blob
		})
	})
}

const renderedPointSize = (scenes: Scene[]) => findDrawnCloud(scenes)?.size.value

const renderedDirectionOf = (scenes: Scene[], axis: Vector3Tuple) => {
	const cloud = findDrawnCloud(scenes)
	if (!cloud) return undefined
	return new Vector3(...axis)
		.transformDirection(cloud.matrix)
		.toArray()
		.map((value) => Math.round(value) + 0)
}

const centeredData = new TextEncoder().encode(
	[
		'# .PCD v.7 - Point Cloud Data file format',
		'VERSION .7',
		'FIELDS x y z rgb',
		'SIZE 4 4 4 4',
		'TYPE F F F F',
		'COUNT 1 1 1 1',
		'WIDTH 2',
		'HEIGHT 1',
		'VIEWPOINT 0 0 0 1 0 0 0',
		'POINTS 2',
		'DATA ascii',
		'0 0 0 4.2108e+06',
		'0.1 0 0.1 4.2108e+06',
	].join('\n')
)

const nextData = new TextEncoder().encode(
	`${new TextDecoder()
		.decode(centeredData)
		.replace('WIDTH 2', 'WIDTH 3')
		.replace('POINTS 2', 'POINTS 3')}\n0.2 0 0.2 4.2108e+06`
)

const unreadableData = new TextEncoder().encode('not a point cloud')

describe('PCD widget', () => {
	const data = new TextEncoder().encode(pcd)
	const label = 'GetPointCloud'
	let user: ReturnType<typeof userEvent.setup>
	let scenes: Scene[]

	beforeEach(() => {
		user = userEvent.setup()
		scenes = observeThreeScenes()
		document.body.style.width = SCENE_WIDTH
	})

	afterEach(() => {
		pipHost.available = false
		document.body.style.width = ''
	})

	it('shows a default point size of 0.02', () => {
		render(Subject, { data, label })

		expect(screen.getByRole('spinbutton', { name: /point size/iu })).toHaveValue(0.02)
	})

	it('shows a default up axis of +z', () => {
		render(Subject, { data, label })

		expect(screen.getByRole('combobox', { name: 'Up axis' })).toHaveTextContent('+z')
	})

	it('offers the screenshot, picture-in-picture, and raw data downloads', () => {
		pipHost.available = true
		render(Subject, { data, label })

		expect(screen.getByRole('button', { name: /screenshot/iu })).toBeInTheDocument()
		expect(screen.getByRole('button', { name: /picture-in-picture/iu })).toBeInTheDocument()
		expect(screen.getByRole('button', { name: /download raw data/iu })).toBeInTheDocument()
	})

	it('stands the cloud on its own +z by default', async () => {
		render(Subject, { data: centeredData, label })
		await cloudSpawned()

		await expect.poll(() => renderedDirectionOf(scenes, [0, 0, 1])).toEqual([0, 0, 1])
	})

	it('renders the point cloud at a point size the user enters', async () => {
		render(Subject, { data: centeredData, label })
		const sizeInput = screen.getByRole('spinbutton', { name: /point size/iu })
		await user.clear(sizeInput)

		await user.type(sizeInput, '0.5')
		await user.tab()
		await cloudSpawned()

		await expect.poll(() => renderedPointSize(scenes)).toBe(0.5)
	})

	it('stands the cloud on the up axis the user selects', async () => {
		render(Subject, { data: centeredData, label })
		await cloudSpawned()
		await expect.poll(() => renderedDirectionOf(scenes, [0, 0, 1])).toEqual([0, 0, 1])

		await user.click(screen.getByRole('combobox', { name: 'Up axis' }))
		await user.click(await screen.findByRole('option', { name: '-y' }))

		await expect.poll(() => renderedDirectionOf(scenes, [0, -1, 0])).toEqual([0, 0, 1])
	})

	it('stands the cloud on -z, the axis opposite the default', async () => {
		render(Subject, { data: centeredData, label })
		await cloudSpawned()
		await expect.poll(() => renderedDirectionOf(scenes, [0, 0, 1])).toEqual([0, 0, 1])

		await user.click(screen.getByRole('combobox', { name: 'Up axis' }))
		await user.click(await screen.findByRole('option', { name: '-z' }))

		await expect.poll(() => renderedDirectionOf(scenes, [0, 0, -1])).toEqual([0, 0, 1])
	})

	it('keeps the point size and the up axis on the cloud a feed replaces', async () => {
		const { rerender } = render(Subject, { data: centeredData, label })
		const sizeInput = screen.getByRole('spinbutton', { name: /point size/iu })
		await user.clear(sizeInput)
		await user.type(sizeInput, '0.5')
		await user.click(screen.getByRole('combobox', { name: 'Up axis' }))
		await user.click(await screen.findByRole('option', { name: '-y' }))
		await cloudSpawned()
		await expect.poll(() => renderedDirectionOf(scenes, [0, -1, 0])).toEqual([0, 0, 1])
		const rewritten = cloudRewritten()

		await rerender({ data: nextData, label })

		await rewritten
		await expect.poll(heldPointCount).toBe(3)
		await expect.poll(() => renderedDirectionOf(scenes, [0, -1, 0])).toEqual([0, 0, 1])
		await expect.poll(() => renderedPointSize(scenes)).toBe(0.5)
	})

	it('mounts more views over a page lifetime than the visualizer allows live worlds', async () => {
		const MOUNTS = 17
		for (let count = 0; count < MOUNTS; count += 1) {
			const rendererReady = sceneCreated()
			const { unmount } = render(Subject, { data: centeredData, label })
			// The visualizer mounts its plugins with its scene, once its renderer is ready.
			await rendererReady
			await screen.findByRole('button', { name: 'Measurement' })
			unmount()
			// The world is freed a microtask after the unmount.
			await Promise.resolve()
		}
		render(Subject, { data: centeredData, label })

		expect(screen.getByRole('group', { name: label })).toBeInTheDocument()
	})

	it('says the point cloud could not be read when its bytes do not parse', async () => {
		render(Subject, { data: unreadableData, label })

		expect(await screen.findByRole('alert')).toHaveTextContent('The point cloud could not be read')
	})

	it('clears the error when the next bytes parse', async () => {
		const { rerender } = render(Subject, { data: unreadableData, label })
		await screen.findByRole('alert')

		await rerender({ data: centeredData, label })

		await expect.poll(() => screen.queryByRole('alert')).not.toBeInTheDocument()
	})

	it('adds the PCD bytes to the dataset, previewed by a capture of the scene', async () => {
		const onConfirm = vi.fn<(capture: MediaFrameCapture) => Promise<void>>(async () => {})
		const form = createRawSnippet(() => ({ render: () => '<p>Host form</p>' }))
		render(Subject, {
			data: centeredData,
			label,
			addToDataset: { form, onConfirm, resourceName: label, methodName: 'getPointCloud' },
		})
		await cloudSpawned()
		await expect.poll(() => renderedPointSize(scenes)).toBe(0.02)
		const captured = captureEncoded()

		await user.click(screen.getByRole('button', { name: 'Add to dataset' }))
		await captured
		await screen.findByRole('img', { name: `Preview of the capture from ${label}` })
		await user.click(screen.getByRole('button', { name: 'Add' }))

		await expect.poll(() => onConfirm.mock.calls.length).toBe(1)
		const [capture] = onConfirm.mock.calls[0] ?? []
		expect(capture?.binaryData).toBe(centeredData)
		expect(capture?.mimeType).toBe('pointcloud/pcd')
		expect(capture?.preview?.mimeType).toBe('image/png')
	})

	it('offers no Add to dataset to a host that takes images only', () => {
		render(Subject, {
			data: centeredData,
			label,
			addToDataset: { onConfirm: async () => {}, resourceName: label, methodName: 'getPointCloud' },
		})

		expect(screen.queryByRole('button', { name: 'Add to dataset' })).not.toBeInTheDocument()
	})

	it('saves a screenshot of the drawn point cloud, not a cleared buffer', async () => {
		const saved: Blob[] = []
		vi.spyOn(URL, 'createObjectURL').mockImplementation((object) => {
			if (object instanceof Blob) saved.push(object)
			return 'blob:screenshot'
		})
		vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
		render(Subject, { data: centeredData, label })
		const sizeInput = screen.getByRole('spinbutton', { name: /point size/iu })
		await user.clear(sizeInput)
		await user.type(sizeInput, '1')
		await user.tab()
		await cloudSpawned()
		await expect.poll(() => renderedPointSize(scenes)).toBe(1)
		await nextFrame()
		await nextFrame()
		const captured = captureEncoded()

		await user.click(screen.getByRole('button', { name: /screenshot/iu }))

		await captured
		await expect.poll(() => saved.length).toBe(1)
		expect(saved[0]?.type).toBe('image/png')
		const bitmap = await createImageBitmap(saved[0])
		const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
		if (!context) throw new Error('No 2D context to read the screenshot')
		context.drawImage(bitmap, 0, 0)
		const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data
		const clear = pixels.slice(0, 4)
		const drawn = pixels.some((value, index) => value !== clear[index % 4])
		expect(drawn).toBe(true)
	})

	it('mounts the measure tool over the scene', async () => {
		const rendererReady = sceneCreated()
		render(Subject, { data: centeredData, label })
		await rendererReady

		expect(await screen.findByRole('button', { name: 'Measurement' })).toBeInTheDocument()
	})

	it('checks Start feed automatically when startAutomatically is true', () => {
		render(Subject, { data, label, startAutomatically: true })

		expect(screen.getByRole('checkbox', { name: 'Start feed automatically' })).toBeChecked()
	})

	it('writes Start feed automatically back to the host when the box is toggled', async () => {
		let written: boolean | undefined = false
		render(Subject, {
			props: {
				data,
				label,
				get startAutomatically() {
					return written
				},
				set startAutomatically(next: boolean | undefined) {
					written = next
				},
			},
		})

		await user.click(screen.getByRole('checkbox', { name: 'Start feed automatically' }))

		expect(written).toBe(true)
	})

	it('draws the actions, Fit, the start checkbox, then Download raw data', () => {
		const fit: MediaFitState = { current: 'keep-ratio', fits: CANVAS_FITS }
		render(Subject, { data, label, startAutomatically: false, fit })

		const parts = [
			screen.getByRole('group', { name: 'Actions' }),
			screen.getByRole('combobox', { name: 'Fit' }),
			screen.getByRole('checkbox', { name: 'Start feed automatically' }),
			screen.getByRole('button', { name: /download raw data/iu }),
		]

		for (const [index, part] of parts.slice(1).entries()) {
			expect(
				parts[index]?.compareDocumentPosition(part) & Node.DOCUMENT_POSITION_FOLLOWING,
				`${part.textContent ?? part.getAttribute('aria-label')} follows its neighbor`
			).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
		}
	})

	it('offers an Add to dataset action in the actions when the host gives a form', () => {
		const form = createRawSnippet(() => ({ render: () => '<p>Host form</p>' }))
		render(Subject, {
			data,
			label,
			addToDataset: {
				form,
				onConfirm: async () => {},
				resourceName: label,
				methodName: 'getPointCloud',
			},
		})

		expect(
			within(screen.getByRole('group', { name: 'Actions' })).getByRole('button', {
				name: 'Add to dataset',
			})
		).toBeInTheDocument()
	})

	it('shows no Fit select when no fit is given', () => {
		render(Subject, { data, label })

		expect(screen.queryByRole('combobox', { name: 'Fit' })).not.toBeInTheDocument()
	})

	it('shows no start checkbox when startAutomatically is not given', () => {
		render(Subject, { data, label })

		expect(
			screen.queryByRole('checkbox', { name: 'Start feed automatically' })
		).not.toBeInTheDocument()
	})

	it('holds Download raw data back with the reason before a point cloud has loaded', () => {
		render(Subject, { data: undefined, label })

		const download = screen.getByRole('button', { name: /download raw data/iu })
		expect(download).toBeDisabled()
		expect(download).not.toHaveAttribute('disabled')
		expect(download).not.toHaveAttribute('aria-busy')
		expect(download).toHaveAccessibleDescription('No point cloud has loaded yet.')
	})

	it('draws the placeholder until the first cloud lands, then draws the scene in its place', async () => {
		const placeholder = createRawSnippet(() => ({ render: () => '<p>Loading cloud</p>' }))
		const { rerender } = render(Subject, { data: undefined, label, placeholder })
		expect(screen.getByText('Loading cloud')).toBeInTheDocument()

		await rerender({ data: centeredData, label, placeholder })

		expect(screen.queryByText('Loading cloud')).not.toBeInTheDocument()
	})

	it('shows no point size or up axis controls while no cloud has landed', () => {
		render(Subject, { data: undefined, label })

		expect(screen.queryByRole('spinbutton', { name: /point size/iu })).not.toBeInTheDocument()
		expect(screen.queryByRole('combobox', { name: 'Up axis' })).not.toBeInTheDocument()
	})

	it('shows the splash and draws no scene while not running', async () => {
		const onStart = vi.fn()
		const { baseElement } = render(Subject, {
			data: centeredData,
			label,
			running: false,
			onStart,
			startLabel: 'Start point cloud',
		})

		expect(baseElement.querySelector('canvas')).toBeNull()
		await user.click(screen.getByRole('button', { name: 'Start point cloud' }))

		expect(onStart).toHaveBeenCalledOnce()
	})

	it('draws the host children after Download raw data', () => {
		const children = createRawSnippet(() => ({ render: () => '<p>Host poll control</p>' }))
		render(Subject, { data, label, children })

		const download = screen.getByRole('button', { name: /download raw data/iu })
		expect(
			download.compareDocumentPosition(screen.getByText('Host poll control')) &
				Node.DOCUMENT_POSITION_FOLLOWING,
			'the host children follow Download raw data'
		).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
	})
})
