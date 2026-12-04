import { act, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { cameraApi, CameraClient, Detection, VisionClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	resourceStatus,
	stageQuery,
	stageResourceStatuses,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../VisionServiceControls.svelte'
import { encodeImage } from './__fixtures__/encode-image'
import { objectWithBoxAndSphere } from './__fixtures__/object-point-clouds'
import HostSubject from './__fixtures__/VisionServiceControlsHost.svelte'

vi.mock('@viamrobotics/svelte-sdk', async () => ({
	...(await import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')),
	createStreamClient: () => ({ mediaStream: undefined }),
}))

const PROPS = { partID: 'test-part', resourceName: 'test-vision' }
const WAIT_TO_START_IMAGE_KEY = 'vision-service-wait-to-start-feed/test-part/test-vision'
const WAIT_TO_START_POINT_CLOUDS_KEY =
	'vision-service-wait-to-start-point-clouds/test-part/test-vision'

const renderSubject = () => render(Subject, { props: PROPS })

const SLOW_MESSAGE = 'This request is taking a long time to complete.'
const SLOW_REQUEST_THRESHOLD_MS = 5000

const FRAME_WIDTH = 640
const FRAME_HEIGHT = 480

const FRAME_GRAY = 128
const FRAME_FILL = `rgb(${FRAME_GRAY.toString()} ${FRAME_GRAY.toString()} ${FRAME_GRAY.toString()})`

const PROPERTIES = {
	classificationsSupported: false,
	detectionsSupported: true,
	objectPointCloudsSupported: true,
	detections3dSupported: false,
	defaultCamera: '',
}

const stageProperties = (properties: Partial<typeof PROPERTIES> = {}) => {
	stageQuery(VisionClient, 'getProperties', { data: { ...PROPERTIES, ...properties } })
}

const stageCameras = (names: string[]) => {
	stageResourceStatuses(names.map((name) => resourceStatus({ name, subtype: 'camera' })))
}

const provideFrame = async ({
	mimeType = 'image/png',
	detections = [],
}: { mimeType?: string; detections?: InstanceType<typeof Detection>[] } = {}) => {
	const bytes = await encodeImage(FRAME_WIDTH, FRAME_HEIGHT, mimeType, FRAME_FILL)
	stageQuery(VisionClient, 'captureAllFromCamera', {
		data: {
			image: new cameraApi.Image({ sourceName: '', image: bytes, mimeType }),
			detections,
			classifications: [],
			objectPointClouds: [],
			detections3d: [],
			extra: undefined,
		},
	})
	return bytes
}

const BOXED_DETECTION = new Detection({
	xMin: 100n,
	yMin: 100n,
	xMax: 300n,
	yMax: 300n,
	confidence: 0.9,
	className: 'Wagyu',
})

const BOX_LEFT_EDGE_STRIP = { x: 96, y: 200, width: 12 }
const BOX_EDGE_MIN_DIFFERENCE = 16

const largestDifferenceFromGray = async (
	bitmap: ImageBitmap,
	strip: { x: number; y: number; width: number }
) => {
	const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
	const context = canvas.getContext('2d')
	if (!context) throw new Error('No 2D context to read the screenshot')
	context.drawImage(bitmap, 0, 0)
	const pixels = context.getImageData(strip.x, strip.y, strip.width, 1).data
	return Math.max(
		...pixels.filter((_, index) => index % 4 !== 3).map((channel) => Math.abs(channel - FRAME_GRAY))
	)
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

const waitForFrame = async (root: ParentNode) => {
	await vi.waitFor(() => {
		const image = root.querySelector('img')
		expect(image?.naturalWidth).toBe(FRAME_WIDTH)
		expect(within(document.body).getByRole('button', { name: 'Legend' })).toBeInTheDocument()
	})
	const image = root.querySelector('img')
	if (!(image?.parentElement instanceof HTMLElement)) throw new Error('No media box was drawn')
	return image.parentElement
}

const imageGroup = () => screen.getByRole('group', { name: 'CaptureAllFromCamera' })

const follows = (first: HTMLElement, second: HTMLElement) =>
	Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)
const pointCloudsGroup = () => screen.getByRole('group', { name: 'GetObjectPointClouds' })

const renderInObjectPointCloudsMode = async () => {
	stageProperties()
	const result = renderSubject()
	await userEvent.click(screen.getByRole('radio', { name: 'Object point clouds' }))
	return result
}

const startPointClouds = () =>
	userEvent.click(screen.getByRole('button', { name: 'Start object point clouds' }))

const pickRate = async (group: HTMLElement, rate: string) => {
	await userEvent.click(within(group).getByRole('combobox', { name: 'Updates' }))
	await userEvent.click(
		within(await screen.findByRole('listbox')).getByRole('option', { name: rate })
	)
}

const addFrameToDataset = async () => {
	await userEvent.click(within(imageGroup()).getByRole('button', { name: 'Add to dataset' }))
	await vi.waitFor(() => {
		expect(screen.getByRole('button', { name: 'Add' })).toBeEnabled()
	})
	await userEvent.click(screen.getByRole('button', { name: 'Add' }))
}

describe('VisionServiceControls', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('preselects the service default camera in the Camera row', () => {
		stageCameras(['cam-1', 'cam-2'])
		stageProperties({ defaultCamera: 'cam-2' })
		renderSubject()

		expect(screen.getByRole('combobox', { name: 'Camera' })).toHaveTextContent('cam-2')
	})

	it('draws the confidence line', () => {
		render(Subject, {
			props: { ...PROPS, minimumConfidence: 0.5, labelConfidences: { person: 0.8, car: 0.6 } },
		})

		expect(screen.getByText('Showing person 0.8, car 0.6, others 0.5 and above')).toBeVisible()
	})

	it('draws the Camera row with Default camera', () => {
		renderSubject()

		expect(screen.getByRole('combobox', { name: 'Camera' })).toHaveTextContent('Default camera')
	})

	it('sends the selected camera name unchanged, with no remote prefix stripped', () => {
		stageCameras(['remote:cam'])
		renderSubject()

		expect(queryRequest('captureAllFromCamera').args).toEqual(['remote:cam', expect.anything()])
	})

	it('starts the image automatically by default', () => {
		renderSubject()

		expect(
			within(imageGroup()).getByRole('checkbox', { name: 'Start feed automatically' })
		).toBeChecked()
		expect(screen.queryByRole('button', { name: 'Start feed' })).not.toBeInTheDocument()
		expect(queryRequest('captureAllFromCamera').options.enabled).toBe(true)
	})

	it('shows the splash and stops the image query when Start feed automatically is unchecked', async () => {
		renderSubject()

		await userEvent.click(
			within(imageGroup()).getByRole('checkbox', { name: 'Start feed automatically' })
		)

		expect(screen.getByRole('button', { name: 'Start feed' })).toBeInTheDocument()
		expect(queryRequest('captureAllFromCamera').options.enabled).toBe(false)
	})

	it('keeps waiting to start the image after it is shown again', async () => {
		const first = renderSubject()
		await userEvent.click(
			within(imageGroup()).getByRole('checkbox', { name: 'Start feed automatically' })
		)
		first.unmount()

		renderSubject()

		expect(screen.getByRole('button', { name: 'Start feed' })).toBeInTheDocument()
	})

	it('starts a waiting image from the splash', async () => {
		localStorage.setItem(WAIT_TO_START_IMAGE_KEY, 'true')
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Start feed' }))

		expect(screen.queryByRole('button', { name: 'Start feed' })).not.toBeInTheDocument()
		expect(queryRequest('captureAllFromCamera').options.enabled).toBe(true)
	})

	it('draws the Camera row first under the image and the refresh row last', () => {
		renderSubject()

		const frame = within(imageGroup())
		const camera = frame.getByRole('combobox', { name: 'Camera' })
		const screenshot = frame.getByRole('button', { name: 'Screenshot' })
		const startAutomatically = frame.getByRole('checkbox', { name: 'Start feed automatically' })
		const updates = frame.getByRole('combobox', { name: 'Updates' })

		expect(follows(camera, screenshot)).toBe(true)
		expect(follows(screenshot, startAutomatically)).toBe(true)
		expect(follows(startAutomatically, updates)).toBe(true)
	})

	it('draws the refresh row inside the CaptureAllFromCamera frame', () => {
		renderSubject()

		expect(within(imageGroup()).getByRole('combobox', { name: 'Updates' })).toBeInTheDocument()
	})

	it.each([
		{ rate: 'every second', capture: 1000, properties: 1000 },
		{ rate: 'every 500 ms', capture: 500, properties: 1000 },
		{ rate: 'live', capture: 50, properties: 1000 },
	])(
		'polls the image every $capture ms and GetProperties every $properties ms at $rate',
		async ({ rate, capture, properties }) => {
			renderSubject()

			await pickRate(imageGroup(), rate)

			expect(queryRequest('captureAllFromCamera').options.refetchInterval).toBe(capture)
			expect(queryRequest('getProperties').options.refetchInterval).toBe(properties)
		}
	)

	it('hides Add to dataset when the app provides no dataset context', () => {
		renderSubject()

		expect(screen.queryByRole('button', { name: 'Add to dataset' })).not.toBeInTheDocument()
	})

	it('adds the frame under the selected camera and its own mime type', async () => {
		stageCameras(['cam-1'])
		await provideFrame({ mimeType: 'image/jpeg' })
		const onAddImage = vi.fn()
		render(HostSubject, { props: { onAddImage, paneClass: 'w-80' } })
		await waitForFrame(screen.getByTestId('pane'))

		await addFrameToDataset()

		await vi.waitFor(() => {
			expect(onAddImage).toHaveBeenCalledWith(
				expect.objectContaining({
					componentType: 'camera',
					componentName: 'cam-1',
					methodName: 'captureAllFromCamera',
					mimeType: 'image/jpeg',
				})
			)
		})
	})

	it('adds the raw frame, with no boxes drawn in', async () => {
		await provideFrame({ detections: [BOXED_DETECTION] })
		const onAddImage = vi.fn()
		render(HostSubject, { props: { onAddImage, paneClass: 'w-80' } })
		await waitForFrame(screen.getByTestId('pane'))

		await addFrameToDataset()

		await vi.waitFor(() => {
			expect(onAddImage).toHaveBeenCalledTimes(1)
		})
		const sent = onAddImage.mock.lastCall?.[0]
		if (typeof sent !== 'object' || sent === null || !('binaryData' in sent)) {
			throw new Error('No image data was added')
		}
		if (!(sent.binaryData instanceof Uint8Array)) throw new Error('The added data is not bytes')
		const bitmap = await createImageBitmap(new Blob([new Uint8Array(sent.binaryData)]))
		expect([bitmap.width, bitmap.height]).toEqual([FRAME_WIDTH, FRAME_HEIGHT])
		expect(await largestDifferenceFromGray(bitmap, BOX_LEFT_EDGE_STRIP)).toBe(0)
	})

	it('renders with no pip provider and shows no Picture-in-picture button', async () => {
		await provideFrame()
		renderSubject()

		await waitForFrame(document.body)

		expect(imageGroup()).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Picture-in-picture' })).not.toBeInTheDocument()
	})

	it('shows Picture-in-picture under a pip provider', () => {
		render(HostSubject, { props: { withPip: true } })

		expect(
			within(imageGroup()).getByRole('button', { name: 'Picture-in-picture' })
		).toBeInTheDocument()
	})

	it('saves a screenshot of the frame with its boxes at the frame resolution', async () => {
		await provideFrame({ detections: [BOXED_DETECTION] })
		const saved = captureSavedBlobs()
		render(HostSubject, { props: { paneClass: 'w-80' } })
		await waitForFrame(screen.getByTestId('pane'))

		await userEvent.click(within(imageGroup()).getByRole('button', { name: 'Screenshot' }))

		await vi.waitFor(() => {
			expect(saved).toHaveLength(1)
		})
		const [blob] = saved
		if (blob === undefined) throw new Error('No screenshot was saved')
		const bitmap = await createImageBitmap(blob)
		expect([bitmap.width, bitmap.height]).toEqual([FRAME_WIDTH, FRAME_HEIGHT])
		expect(
			await largestDifferenceFromGray(bitmap, BOX_LEFT_EDGE_STRIP),
			'a screenshot without the boxes is plain gray along the box edge'
		).toBeGreaterThan(BOX_EDGE_MIN_DIFFERENCE)
	})

	it('shows no Mode toggle before GetProperties answers', () => {
		renderSubject()

		expect(screen.queryByRole('radio', { name: 'Object point clouds' })).not.toBeInTheDocument()
		expect(screen.getByRole('heading', { name: 'CaptureAllFromCamera' })).toBeInTheDocument()
		expect(imageGroup()).toBeInTheDocument()
	})

	it('shows no Mode toggle when GetProperties reports object point clouds unsupported', () => {
		stageProperties({ objectPointCloudsSupported: false })

		renderSubject()

		expect(screen.queryByRole('radio', { name: 'Object point clouds' })).not.toBeInTheDocument()
		expect(screen.queryByRole('heading', { name: 'GetObjectPointClouds' })).not.toBeInTheDocument()
	})

	it('opens on Detections mode when GetProperties reports object point clouds supported', () => {
		stageProperties()

		renderSubject()

		expect(screen.getByRole('radio', { name: 'Detections' })).toBeChecked()
		expect(screen.getByRole('heading', { name: 'CaptureAllFromCamera' })).toBeInTheDocument()
		expect(screen.queryByRole('group', { name: 'GetObjectPointClouds' })).not.toBeInTheDocument()
	})

	it('swaps the capture for the object point clouds splash in Object point clouds mode', async () => {
		await renderInObjectPointCloudsMode()

		expect(screen.getByRole('heading', { name: 'GetObjectPointClouds' })).toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Start object point clouds' })).toBeInTheDocument()
		expect(screen.queryByRole('group', { name: 'CaptureAllFromCamera' })).not.toBeInTheDocument()
	})

	it('waits to start object point clouds by default', async () => {
		await renderInObjectPointCloudsMode()

		expect(
			within(pointCloudsGroup()).getByRole('checkbox', { name: 'Start feed automatically' })
		).not.toBeChecked()
	})

	it('stops the capture query while Object point clouds mode is shown', async () => {
		await renderInObjectPointCloudsMode()

		expect(queryRequest('captureAllFromCamera').options.enabled).toBe(false)
	})

	it('shows the GetObjectPointClouds splash until Start object point clouds is pressed', async () => {
		await renderInObjectPointCloudsMode()

		await startPointClouds()

		expect(
			screen.queryByRole('button', { name: 'Start object point clouds' })
		).not.toBeInTheDocument()
	})

	it('starts object point clouds automatically after the setting is turned on and shown again', async () => {
		const first = await renderInObjectPointCloudsMode()
		await userEvent.click(
			within(pointCloudsGroup()).getByRole('checkbox', { name: 'Start feed automatically' })
		)
		first.unmount()

		renderSubject()
		await userEvent.click(screen.getByRole('radio', { name: 'Object point clouds' }))

		expect(
			screen.queryByRole('button', { name: 'Start object point clouds' })
		).not.toBeInTheDocument()
	})

	it('sends GetObjectPointClouds for the selected camera', async () => {
		stageCameras(['cam-1'])
		await renderInObjectPointCloudsMode()

		expect(queryRequest('getObjectPointClouds').args).toEqual(['cam-1'])
	})

	it('holds GetObjectPointClouds until started', async () => {
		await renderInObjectPointCloudsMode()

		expect(queryRequest('getObjectPointClouds').options.enabled).toBe(false)
	})

	it('sends GetObjectPointClouds once started', async () => {
		await renderInObjectPointCloudsMode()

		await startPointClouds()

		expect(queryRequest('getObjectPointClouds').options.enabled).toBe(true)
	})

	it("reads the objects' camera point cloud only once started", async () => {
		stageCameras(['cam-1'])
		await renderInObjectPointCloudsMode()
		expect(queryRequest('getPointCloud').options.enabled).toBe(false)

		await startPointClouds()

		expect(queryRequest('getPointCloud').options.enabled).toBe(true)
	})

	it('stops reading the camera point cloud with Show camera point cloud unchecked', async () => {
		stageCameras(['cam-1'])
		await renderInObjectPointCloudsMode()
		await startPointClouds()

		await userEvent.click(
			within(pointCloudsGroup()).getByRole('checkbox', { name: 'Show camera point cloud' })
		)

		expect(queryRequest('getPointCloud').options.enabled).toBe(false)
	})

	it('reads no camera point cloud when no camera can be named', async () => {
		localStorage.setItem(WAIT_TO_START_POINT_CLOUDS_KEY, 'false')
		await renderInObjectPointCloudsMode()

		expect(queryRequest('getPointCloud').options.enabled).toBe(false)
	})

	it('keeps GetObjectPointClouds off in Detections mode, even with its start setting on', () => {
		localStorage.setItem(WAIT_TO_START_POINT_CLOUDS_KEY, 'false')
		stageProperties()

		renderSubject()

		expect(queryRequest('getObjectPointClouds').options.enabled).toBe(false)
	})

	it('reads the objects and the camera point cloud together each round', async () => {
		vi.useFakeTimers()
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
		stageCameras(['cam-1'])
		stageProperties()
		renderSubject()
		await user.click(screen.getByRole('radio', { name: 'Object point clouds' }))
		await user.click(screen.getByRole('button', { name: 'Start object point clouds' }))
		await user.click(within(pointCloudsGroup()).getByRole('button', { name: 'Resume' }))
		await user.click(within(pointCloudsGroup()).getByRole('combobox', { name: 'Updates' }))
		await user.click(
			within(screen.getByRole('listbox')).getByRole('option', { name: 'every 500 ms' })
		)
		const objects = queryRequest('getObjectPointClouds')
		const cloud = queryRequest('getPointCloud')
		const before = { objects: objects.fetches, cloud: cloud.fetches }

		await act(() => vi.advanceTimersByTimeAsync(500))

		expect({
			objects: objects.fetches - before.objects,
			cloud: cloud.fetches - before.cloud,
		}).toEqual({ objects: 1, cloud: 1 })
	})

	it("keeps the last round's objects until the camera point cloud of the next round settles", async () => {
		stageCameras(['cam-1'])
		stageProperties()
		stageQuery(VisionClient, 'getObjectPointClouds', { data: [objectWithBoxAndSphere] })
		stageQuery(CameraClient, 'getPointCloud', { data: objectWithBoxAndSphere.pointCloud })
		localStorage.setItem(WAIT_TO_START_POINT_CLOUDS_KEY, 'false')
		renderSubject()
		await userEvent.click(screen.getByRole('radio', { name: 'Object point clouds' }))
		await vi.waitFor(() => {
			expect(screen.getAllByRole('group', { name: /^Object \d+$/u })).toHaveLength(1)
		})

		stageQuery(CameraClient, 'getPointCloud', {})
		stageQuery(VisionClient, 'getObjectPointClouds', {
			data: [objectWithBoxAndSphere, objectWithBoxAndSphere],
		})
		await tick()

		expect(screen.getAllByRole('group', { name: /^Object \d+$/u })).toHaveLength(1)
		stageQuery(CameraClient, 'getPointCloud', { data: objectWithBoxAndSphere.pointCloud })
		await vi.waitFor(() => {
			expect(screen.getAllByRole('group', { name: /^Object \d+$/u })).toHaveLength(2)
		})
	})

	it("shows a failing capture query in the section's error indicator", () => {
		stageQuery(VisionClient, 'captureAllFromCamera', { error: new Error('capture failed') })

		renderSubject()

		expect(
			screen.getByRole('button', { name: 'CaptureAllFromCamera: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})

	it("shows a failing point cloud query in the section's error indicator", async () => {
		stageQuery(VisionClient, 'getObjectPointClouds', { error: new Error('point clouds failed') })
		await renderInObjectPointCloudsMode()

		await startPointClouds()

		expect(
			screen.getByRole('button', { name: 'GetObjectPointClouds: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})

	it('shows the slow request message once a fetch passes the threshold', async () => {
		vi.useFakeTimers()
		stageProperties()
		stageQuery(VisionClient, 'captureAllFromCamera', {})
		renderSubject()
		expect(screen.queryByText(SLOW_MESSAGE)).not.toBeInTheDocument()

		await act(() => vi.advanceTimersByTimeAsync(SLOW_REQUEST_THRESHOLD_MS))

		expect(screen.getByText(SLOW_MESSAGE)).toBeInTheDocument()
	})

	it('shows the slow request message for started point clouds that stay in flight', async () => {
		vi.useFakeTimers()
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
		stageProperties()
		stageQuery(VisionClient, 'getObjectPointClouds', {})
		renderSubject()
		await user.click(screen.getByRole('radio', { name: 'Object point clouds' }))
		await user.click(screen.getByRole('button', { name: 'Start object point clouds' }))

		await act(() => vi.advanceTimersByTimeAsync(SLOW_REQUEST_THRESHOLD_MS))

		expect(screen.getByText(SLOW_MESSAGE)).toBeInTheDocument()
	})

	it('shows no slow request message for started point clouds that are not fetching', async () => {
		vi.useFakeTimers()
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
		stageProperties()
		stageQuery(VisionClient, 'getObjectPointClouds', { data: [] })
		renderSubject()
		await user.click(screen.getByRole('radio', { name: 'Object point clouds' }))
		await user.click(screen.getByRole('button', { name: 'Start object point clouds' }))

		await act(() => vi.advanceTimersByTimeAsync(SLOW_REQUEST_THRESHOLD_MS))

		expect(screen.queryByText(SLOW_MESSAGE)).not.toBeInTheDocument()
	})

	it.each([
		{ width: 320, isOpen: 'false' },
		{ width: 671, isOpen: 'false' },
		{ width: 672, isOpen: 'true' },
		{ width: 720, isOpen: 'true' },
	])(
		'sets the legend aria-expanded to $isOpen in a $width px container',
		async ({ width, isOpen }) => {
			await provideFrame()
			const target = document.createElement('div')
			target.style.width = `${width.toString()}px`
			document.body.append(target)

			render(Subject, { props: PROPS, target })
			await waitForFrame(target)

			expect(within(target).getByRole('button', { name: 'Legend' })).toHaveAttribute(
				'aria-expanded',
				isOpen
			)
			target.remove()
		}
	)
})

describe('VisionServiceControls in a 320 px pane', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('fits the widget root and the pane once the frame is drawn', async () => {
		await provideFrame()
		const { pane, root } = await renderInPane(Subject, { resourceName: 'test-vision' })
		await waitForFrame(pane)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it('draws the frame at the full pane width and its ratio', async () => {
		await provideFrame()
		const { pane } = await renderInPane(Subject, { resourceName: 'test-vision' })

		const box = await waitForFrame(pane)
		const boxRect = box.getBoundingClientRect()

		expect(boxRect.width).toBeCloseTo(pane.clientWidth, 0)
		expect(boxRect.height).toBeCloseTo((boxRect.width * FRAME_HEIGHT) / FRAME_WIDTH, 0)
	})

	it('draws the boxes canvas over the whole frame', async () => {
		await provideFrame()
		const { pane } = await renderInPane(Subject, { resourceName: 'test-vision' })

		const box = await waitForFrame(pane)
		const boxRect = box.getBoundingClientRect()

		const canvas = box.querySelector('canvas')
		if (canvas === null) throw new Error('No boxes canvas was drawn')
		expect(canvas.getBoundingClientRect().width).toBeCloseTo(boxRect.width, 0)
		expect(canvas.getBoundingClientRect().height).toBeCloseTo(boxRect.height, 0)
	})
})
