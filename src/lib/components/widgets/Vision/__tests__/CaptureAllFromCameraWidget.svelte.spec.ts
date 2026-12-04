import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import {
	cameraApi,
	Classification,
	commonApi,
	Detection,
	Detection3D,
	GeometriesInFrame,
	Geometry,
	PointCloudObject,
	Pose,
	PoseInFrame,
	RectangularPrism,
	Struct,
	Transform,
	Vector3,
	visionApi,
	VisionClient,
} from '@viamrobotics/sdk'
import {
	holdRefetches,
	queryRequest,
	refetchCall,
	resourceStatus,
	stageQuery,
	stageResourceStatuses,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../CaptureAllFromCameraWidget.svelte'
import HostSubject from './__fixtures__/CaptureAllFromCameraHost.svelte'
import { encodeImage } from './__fixtures__/encode-image'

vi.mock('@viamrobotics/svelte-sdk', async () => ({
	...(await import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')),
	createStreamClient: () => ({ mediaStream: undefined }),
}))

const PROPS = { partID: 'test-part', resourceName: 'test-vision' }
const METHOD = 'captureAllFromCamera'

const captureQuery = () => queryRequest(METHOD)

const captureButton = () => screen.getByRole('button', { name: 'Capture' })

const sentFlags = () => {
	const { args } = captureQuery()
	if (!Array.isArray(args)) throw new Error('CaptureAllFromCamera was given no arguments')
	return args[1]
}

const stageCameras = (names: string[]) => {
	stageResourceStatuses(names.map((name) => resourceStatus({ name, subtype: 'camera' })))
}

const supports = ({
	detections,
	classifications,
	objectPointClouds,
	detections3d = false,
	defaultCamera = '',
}: {
	detections: boolean
	classifications: boolean
	objectPointClouds: boolean
	detections3d?: boolean
	defaultCamera?: string
}) => {
	stageQuery(VisionClient, 'getProperties', {
		data: {
			detectionsSupported: detections,
			classificationsSupported: classifications,
			objectPointCloudsSupported: objectPointClouds,
			detections3dSupported: detections3d,
			defaultCamera,
		},
	})
}

const IMAGE_WIDTH = 4
const IMAGE_HEIGHT = 3

const respond = async ({
	mimeType = 'image/png',
	detections = [],
	classifications = [],
	objectPointClouds = [],
	detections3d = [],
	extra,
}: {
	mimeType?: string
	detections?: visionApi.Detection[]
	classifications?: visionApi.Classification[]
	objectPointClouds?: commonApi.PointCloudObject[]
	detections3d?: visionApi.Detection3D[]
	extra?: Struct
} = {}) => {
	const bytes = await encodeImage(IMAGE_WIDTH, IMAGE_HEIGHT, mimeType)
	stageQuery(VisionClient, METHOD, {
		data: {
			image: new cameraApi.Image({ sourceName: '', image: bytes, mimeType }),
			detections,
			classifications,
			objectPointClouds,
			detections3d,
			extra,
		},
	})
	return bytes
}

const captureSavedBlobs = () => {
	const blobsByUrl = new Map<string, Blob>()
	const saved: Blob[] = []
	const createObjectURL = URL.createObjectURL.bind(URL)
	vi.spyOn(URL, 'createObjectURL').mockImplementation((object) => {
		const url = createObjectURL(object)
		if (object instanceof Blob) blobsByUrl.set(url, object)
		return url
	})
	vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
		this: HTMLAnchorElement
	) {
		const blob = blobsByUrl.get(this.href)
		if (blob) saved.push(blob)
	})
	return saved
}

const pcdWithPoints = (count: number) =>
	new TextEncoder().encode(
		['VERSION 0.7', 'FIELDS x y z', `POINTS ${count.toString()}`, 'DATA ascii', ''].join('\n')
	)

const renderCaptured = async () => {
	const view = render(Subject, { props: PROPS })
	await userEvent.click(captureButton())
	return view
}

const openReturn = async () => {
	await userEvent.click(screen.getByRole('combobox', { name: 'Return' }))
	return screen.findByRole('listbox')
}

describe('CaptureAllFromCamera widget', () => {
	beforeEach(() => {
		stageQuery(VisionClient, 'getProperties', { settled: true })
	})

	it('creates the capture query disabled, so nothing is sent on render', () => {
		render(Subject, { props: PROPS })

		expect(captureQuery().options).toMatchObject({ enabled: false })
		expect(captureQuery().fetches).toBe(0)
	})

	it('sends a capture when Capture is pressed, and draws its result', async () => {
		supports({ detections: true, classifications: false, objectPointClouds: false })
		await respond()
		await renderCaptured()

		expect(captureQuery().fetches).toBe(1)
		expect(screen.getByRole('group', { name: 'CaptureAllFromCamera' })).toBeVisible()
	})

	it('keeps Capture drawn, busy, and held back with its reason until GetProperties settles', () => {
		stageQuery(VisionClient, 'getProperties', {})

		render(Subject, { props: PROPS })

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
		expect(captureButton().closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
		expect(captureButton()).toHaveAttribute('aria-disabled', 'true')
		expect(captureButton()).toHaveAccessibleDescription('Wait for GetProperties to answer.')
		expect(captureQuery().fetches).toBe(0)
	})

	it('holds Capture back while a capture is in flight, and drops a press', async () => {
		holdRefetches(METHOD)
		await respond()
		render(Subject, { props: PROPS })
		await userEvent.click(captureButton())
		await refetchCall(METHOD).resolve()
		const button = captureButton()
		await userEvent.click(button)

		await userEvent.click(button)

		expect(button).toBeDisabled()
		expect(button).not.toHaveAttribute('disabled')
		expect(button).not.toHaveAttribute('aria-busy')
		expect(button).toHaveAccessibleDescription('Wait for the capture in flight to finish.')
		expect(captureQuery().fetches).toBe(2)
	})

	it('says Capturing while a capture is in flight', async () => {
		holdRefetches(METHOD)
		stageQuery(VisionClient, METHOD, {
			data: {
				image: undefined,
				detections: [],
				classifications: [],
				objectPointClouds: [],
				detections3d: [],
				extra: undefined,
			},
		})
		render(Subject, { props: PROPS })
		await userEvent.click(captureButton())
		await refetchCall(METHOD).resolve()
		await userEvent.click(captureButton())

		expect(screen.getByTestId('status-line')).toHaveTextContent('Capturing.')
	})

	it('releases Capture when GetProperties failed', async () => {
		stageQuery(VisionClient, 'getProperties', { error: new Error('no properties') })
		render(Subject, { props: PROPS })
		const button = captureButton()

		await userEvent.click(button)

		expect(button).toBeEnabled()
		expect(captureQuery().fetches).toBe(1)
	})

	it('lists each 3D detection with its transforms', async () => {
		supports({
			detections: false,
			classifications: false,
			objectPointClouds: false,
			detections3d: true,
		})
		await respond({
			detections3d: [
				new Detection3D({
					transforms: [
						new Transform({
							referenceFrame: 'mug',
							poseInObserverFrame: new PoseInFrame({ referenceFrame: 'cam-1' }),
						}),
					],
				}),
			],
		})

		await renderCaptured()

		const list = screen.getByRole('list', { name: '3D detections' })
		expect(within(list).getByRole('button', { name: '3D detection 1' })).toBeInTheDocument()
		expect(within(list).getByRole('group', { name: 'mug' })).toHaveTextContent('cam-1')
	})

	it("lists the response's extra values", async () => {
		await respond({ extra: Struct.fromJson({ model: 'yolo' }) })

		await renderCaptured()

		expect(screen.getByText('model')).toBeInTheDocument()
		expect(screen.getByText('"yolo"')).toBeInTheDocument()
	})

	it('says a failed capture failed', async () => {
		stageQuery(VisionClient, METHOD, { error: new Error('no camera') })
		render(Subject, { props: PROPS })

		await userEvent.click(captureButton())

		await vi.waitFor(() =>
			expect(screen.getByTestId('status-line')).toHaveTextContent('Capture failed')
		)
	})

	it('turns on each flag GetProperties reports supported', () => {
		supports({
			detections: true,
			classifications: false,
			objectPointClouds: true,
			detections3d: true,
		})

		render(Subject, { props: PROPS })

		expect(screen.getByRole('combobox', { name: 'Return' })).toHaveTextContent(
			'Image, Detections, Object point clouds, 3D detections'
		)
		expect(sentFlags()).toEqual({
			returnImage: true,
			returnDetections: true,
			returnClassifications: false,
			returnObjectPointClouds: true,
			returnDetections3d: true,
		})
	})

	it('returns only the image until GetProperties answers', () => {
		render(Subject, { props: PROPS })

		expect(sentFlags()).toEqual({
			returnImage: true,
			returnDetections: false,
			returnClassifications: false,
			returnObjectPointClouds: false,
			returnDetections3d: false,
		})
	})

	it('keeps an unsupported flag disabled and off when it is picked', async () => {
		supports({ detections: true, classifications: false, objectPointClouds: false })
		render(Subject, { props: PROPS })
		const listbox = await openReturn()
		const option = within(listbox).getByRole('option', { name: 'Classifications' })

		await userEvent.setup({ pointerEventsCheck: 0 }).click(option)

		expect(option).toHaveAttribute('aria-disabled', 'true')
		expect(option).toHaveAttribute('aria-selected', 'false')
		expect(sentFlags()).toMatchObject({ returnClassifications: false })
	})

	it('sends every flag off once the user clears them all', async () => {
		supports({ detections: true, classifications: false, objectPointClouds: false })
		render(Subject, { props: PROPS })
		const listbox = await openReturn()

		await userEvent.click(within(listbox).getByRole('option', { name: 'Image' }))
		await userEvent.click(within(listbox).getByRole('option', { name: 'Detections' }))

		expect(sentFlags()).toEqual({
			returnImage: false,
			returnDetections: false,
			returnClassifications: false,
			returnObjectPointClouds: false,
			returnDetections3d: false,
		})
		expect(screen.getByRole('button', { name: 'Capture' })).toBeEnabled()
	})

	it("sends the Camera row's camera", () => {
		stageCameras(['cam-1'])

		render(Subject, { props: PROPS })

		expect(screen.getByRole('combobox', { name: 'Camera' })).toHaveTextContent('cam-1')
		expect(captureQuery().args).toEqual(['cam-1', expect.anything()])
	})

	it('hides the Camera row and sends the cameraName it is given', () => {
		stageCameras(['cam-1'])

		render(Subject, { props: { ...PROPS, cameraName: 'cam-2' } })

		expect(screen.queryByRole('combobox', { name: 'Camera' })).not.toBeInTheDocument()
		expect(captureQuery().args).toEqual(['cam-2', expect.anything()])
	})

	it('draws no frame and asks for a capture before the first response', () => {
		render(Subject, { props: PROPS })

		expect(screen.queryByRole('group', { name: 'CaptureAllFromCamera' })).not.toBeInTheDocument()
		expect(screen.getByText('Press Capture to read the camera')).toBeInTheDocument()
	})

	it('draws the captured image at its natural size', async () => {
		await respond()

		await renderCaptured()

		const image = within(screen.getByRole('group', { name: 'CaptureAllFromCamera' })).getByRole(
			'img'
		)
		if (!(image instanceof HTMLImageElement)) throw new Error('The captured image is not an img')
		await image.decode()
		expect([image.naturalWidth, image.naturalHeight]).toEqual([IMAGE_WIDTH, IMAGE_HEIGHT])
	})

	it('offers Screenshot in the frame', async () => {
		await respond()

		await renderCaptured()

		const frame = screen.getByRole('group', { name: 'CaptureAllFromCamera' })
		expect(within(frame).getByRole('button', { name: 'Screenshot' })).toBeVisible()
	})

	it("saves the response's own bytes with Screenshot", async () => {
		const bytes = await respond({ mimeType: 'image/jpeg' })
		const saved = captureSavedBlobs()
		await renderCaptured()

		await userEvent.click(screen.getByRole('button', { name: 'Screenshot' }))

		await vi.waitFor(() => {
			expect(saved).toHaveLength(1)
		})
		const [blob] = saved
		if (blob === undefined) throw new Error('No screenshot was saved')
		expect(blob.type).toBe('image/jpeg')
		expect(new Uint8Array(await blob.arrayBuffer())).toEqual(bytes)
	})

	it("adds the response's own bytes to the dataset", async () => {
		const bytes = await respond()
		const onAddImage = vi.fn()
		render(HostSubject, { props: { onAddImage } })
		await userEvent.click(captureButton())

		await userEvent.click(screen.getByRole('button', { name: 'Add to dataset' }))
		await vi.waitFor(() => {
			expect(screen.getByRole('button', { name: 'Add' })).toBeEnabled()
		})
		await userEvent.click(screen.getByRole('button', { name: 'Add' }))

		await vi.waitFor(() => {
			expect(onAddImage).toHaveBeenCalledWith(expect.objectContaining({ binaryData: bytes }))
		})
	})

	it('adds the image under the picked camera and its own mime type', async () => {
		stageCameras(['cam-1'])
		await respond({ mimeType: 'image/jpeg' })
		const onAddImage = vi.fn()
		render(HostSubject, { props: { onAddImage } })
		await userEvent.click(captureButton())

		await userEvent.click(screen.getByRole('button', { name: 'Add to dataset' }))
		await vi.waitFor(() => {
			expect(screen.getByRole('button', { name: 'Add' })).toBeEnabled()
		})
		await userEvent.click(screen.getByRole('button', { name: 'Add' }))

		await vi.waitFor(() => {
			expect(onAddImage).toHaveBeenCalledWith(
				expect.objectContaining({
					componentName: 'cam-1',
					methodName: 'captureAllFromCamera',
					mimeType: 'image/jpeg',
				})
			)
		})
	})

	it("adds an image from the default camera under the service's default camera name", async () => {
		supports({
			detections: true,
			classifications: true,
			objectPointClouds: true,
			defaultCamera: 'cam-default',
		})
		await respond()
		const onAddImage = vi.fn()
		render(HostSubject, { props: { onAddImage, cameraName: '' } })
		await userEvent.click(captureButton())

		await userEvent.click(screen.getByRole('button', { name: 'Add to dataset' }))
		await vi.waitFor(() => {
			expect(screen.getByRole('button', { name: 'Add' })).toBeEnabled()
		})
		await userEvent.click(screen.getByRole('button', { name: 'Add' }))

		await vi.waitFor(() => {
			expect(onAddImage).toHaveBeenCalledWith(
				expect.objectContaining({ componentName: 'cam-default' })
			)
		})
	})

	it('draws the detections and classifications in the response as rows', async () => {
		supports({ detections: true, classifications: true, objectPointClouds: false })
		await respond({
			detections: [
				new Detection({
					xMin: 1n,
					yMin: 2n,
					xMax: 3n,
					yMax: 4n,
					confidence: 0.5,
					className: 'dog',
				}),
			],
			classifications: [new Classification({ className: 'tabby cat', confidence: 0.912 })],
		})

		await renderCaptured()

		expect(
			within(screen.getByRole('list', { name: 'Detections' })).getByRole('listitem')
		).toHaveTextContent('dog 50.00 % (1, 2) to (3, 4)')
		expect(
			within(screen.getByRole('list', { name: 'Classifications' })).getByRole('listitem')
		).toHaveTextContent('tabby cat 91.20 %')
	})

	it('draws each object as its point count with its geometries in a folder', async () => {
		supports({ detections: false, classifications: false, objectPointClouds: true })
		await respond({
			objectPointClouds: [
				new PointCloudObject({
					pointCloud: pcdWithPoints(18_432),
					geometries: new GeometriesInFrame({
						referenceFrame: 'world',
						geometries: [
							new Geometry({
								label: 'crate',
								center: new Pose({ x: 1, y: 2, z: 3 }),
								geometryType: {
									case: 'box',
									value: new RectangularPrism({ dimsMm: new Vector3({ x: 1, y: 1, z: 1 }) }),
								},
							}),
						],
					}),
				}),
			],
		})

		await renderCaptured()

		const row = within(screen.getByRole('list', { name: 'Objects' })).getByRole('listitem')
		expect(within(row).getByRole('group', { name: 'Object 1' })).toHaveTextContent('18432 points')
		expect(within(row).getByRole('button', { name: 'Geometries' })).toBeInTheDocument()
	})

	it('reads - in each supported list when a capture returns nothing', async () => {
		supports({ detections: true, classifications: true, objectPointClouds: true })
		await respond()

		await renderCaptured()

		expect(screen.getByRole('group', { name: 'Detections' })).toHaveTextContent('-')
		expect(screen.getByRole('group', { name: 'Classifications' })).toHaveTextContent('-')
		expect(screen.getByRole('group', { name: 'Objects' })).toHaveTextContent('-')
	})

	it('draws no list for a capability GetProperties reports unsupported', async () => {
		supports({ detections: true, classifications: false, objectPointClouds: false })
		await respond()

		await renderCaptured()

		expect(screen.getByRole('group', { name: 'Detections' })).toBeInTheDocument()
		expect(screen.queryByRole('group', { name: 'Classifications' })).not.toBeInTheDocument()
		expect(screen.queryByRole('group', { name: 'Objects' })).not.toBeInTheDocument()
	})
})
