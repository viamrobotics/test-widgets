import type { MediaFit } from '#lib/components/MediaFrame/media-fit.js'
import type { DatasetFormProps } from '#lib/components/MediaFrame/media-frame-capture.js'
import type { PixelSize } from '#lib/components/pixel-size.js'

import { fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { cameraApi, CameraClient, commonApi, RobotClient } from '@viamrobotics/sdk'
import { follows } from '#lib/components/__tests__/fixtures/dom-order.js'
import {
	frameOptionsButton,
	openFrameOptions,
} from '#lib/components/__tests__/fixtures/frame-options.js'
import { statusLine } from '#lib/components/__tests__/fixtures/locators.js'
import {
	holdRefetches,
	queryRequest,
	queryRequests,
	refetchCall,
	stageQuery,
	stageStream,
	streamRequests,
	stubRobotClient,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { RefetchRates } from '#lib/components/refetch-interval-store.svelte.js'
import { createRawSnippet } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest'

import type { PolledImage } from './fixtures/polled-image'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import { pcd } from '../../PCD/__tests__/fixtures/pcd'
import { VIAM_DEPTH_MIME_TYPE } from '../decode-viam-depth'
import Subject from './fixtures/CameraControlsHost.svelte'
import { capturedAtOf } from './fixtures/captured-at-of.ts'
import { encodeDepthFrame } from './fixtures/encode-depth-frame.ts'
import { buildJpegWithXmp, equirectangularXmp, gpanoXmp } from './fixtures/jpeg-with-xmp'

const stream = vi.hoisted(() => {
	const options: PixelSize[] = []
	const state: {
		setOptionsFailure: Error | undefined
		options: PixelSize[]
		setOptions: (name: string, width: number, height: number) => void
		resetOptions: (name: string) => void
	} = {
		setOptions: vi.fn<(name: string, width: number, height: number) => void>(),
		resetOptions: vi.fn<(name: string) => void>(),
		setOptionsFailure: undefined,
		options,
	}

	return state
})

const partID = 'test-part'

const resourceName = 'test-camera'

const waitToStartFeedKey = `camera-wait-to-start-feed/${partID}/${resourceName}`

const waitToStartPointCloudKey = `camera-wait-to-start-point-cloud/${partID}/${resourceName}`

const pointCloudRateKey = `control-card-refresh/${partID}/${resourceName}/camera-point-cloud`

const feedRateKey = `control-card-refresh/${partID}/${resourceName}/camera`

const imageFitKey = `camera-media-fit/${partID}/${resourceName}`

const pointCloudFitKey = `camera-point-cloud-fit/${partID}/${resourceName}`

const liveInterval = '33.3333'

const pngSignature = [0x89, 0x50, 0x4e, 0x47]

const stoppers: (() => void)[] = []

const capturedAt = capturedAtOf(new commonApi.ResponseMetadata({ capturedAt: {} }))

const unrecognizedFitFromConfig: MediaFit = JSON.parse('"zoom"')

let blobs: Map<string, Blob>
let download: MockInstance<typeof HTMLAnchorElement.prototype.click>
let downloadedUrls: string[]
let downloaded: Promise<void>

interface AutoplayState {
	autoplay: boolean
}

function stageImages(images: PolledImage[]) {
	stageQuery(CameraClient, 'getImages', {
		data: { images, metadata: { capturedAt } },
	})
}

function stageProperties(supportsPcd: boolean) {
	stageQuery(CameraClient, 'getProperties', {
		data: new cameraApi.GetPropertiesResponse({ supportsPcd }),
	})
}

function pickImagesRequest(which: 'feed' | 'probe' | 'export') {
	const order = { feed: 0, probe: 1, export: 2 }
	const request = queryRequests().filter((entry) => entry.method === 'getImages')[order[which]]
	if (!request) throw new Error(`The camera made no ${which} GetImages query`)
	return request
}

function controlsSection() {
	const section = screen.getByRole('heading', { name: 'Live feed' }).closest('section')
	if (!section) throw new Error('No section around the Live feed heading')
	return within(section)
}

function groupFor(mode: string) {
	return within(screen.getByRole('group', { name: mode }))
}

function optionsFor(mode: string) {
	const frame = groupFor(mode).getByRole('group', { name: resourceName })
	if (!frame.contains(frameOptionsButton(resourceName))) {
		throw new Error(`The ${mode} frame has no options button`)
	}

	return within(openFrameOptions(resourceName))
}

function resolutionSelect() {
	return optionsFor('Image').getByRole('combobox', { name: 'Resolution (width x height)' })
}

async function savedFile() {
	const url = downloadedUrls[0]
	const blob = url ? blobs.get(url) : undefined
	if (!blob) throw new Error('No file was saved')
	return { type: blob.type, bytes: [...new Uint8Array(await blob.arrayBuffer())] }
}

async function savedImageSize() {
	const { bytes } = await savedFile()
	const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]))
	return { width: bitmap.width, height: bitmap.height }
}

function expectOptionsFitPanel(panel: HTMLElement) {
	expect(panel.scrollWidth, 'the options panel does not scroll sideways').toBeLessThanOrEqual(
		panel.clientWidth
	)
}

function expectWithinPane(pane: HTMLElement, root: HTMLElement) {
	expect(root.scrollWidth, 'the widget root does not scroll sideways').toBeLessThanOrEqual(
		root.clientWidth
	)

	expect(pane.scrollWidth, 'the pane does not scroll sideways').toBeLessThanOrEqual(
		pane.clientWidth
	)
}

function startsAutomatically(mode: string) {
	return optionsFor(mode).getByRole('checkbox', { name: 'Start feed automatically' })
}

function mediaBox() {
	const box = screen.getByRole('group', { name: resourceName }).firstElementChild
	if (!(box instanceof HTMLElement)) throw new Error('The frame drew no media box')
	return box
}

function visualizerViewGizmo() {
	return mediaBox().querySelector('div[style*="border-radius: 100%"]')
}

function mediaBoxRatio() {
	const { width, height } = mediaBox().getBoundingClientRect()
	return width / height
}

function videoElement() {
	return screen.getByLabelText<HTMLVideoElement>(`${resourceName} stream`)
}

function playingStreamNamed(name: string, width: number, height: number) {
	const canvas = document.createElement('canvas')
	canvas.width = width
	canvas.height = height
	const context = canvas.getContext('2d')
	if (!context) throw new Error('No 2D context to draw the test frame')
	const mediaStream = canvas.captureStream()
	let shade = 255
	const paint = () => {
		shade = shade === 255 ? 254 : 255
		context.fillStyle = `rgb(${shade} 0 0)`
		context.fillRect(0, 0, width, height)
	}

	paint()
	const timer = setInterval(paint, 16)
	stoppers.push(() => {
		clearInterval(timer)
		for (const track of mediaStream.getTracks()) track.stop()
	})

	Object.defineProperty(mediaStream, 'id', { value: name })
	return mediaStream
}

function untilDrawn(isReady: () => boolean) {
	return new Promise<void>((resolve) => {
		const observer = new MutationObserver(() => {
			if (!isReady()) return
			observer.disconnect()
			resolve()
		})

		observer.observe(document.body, {
			attributes: true,
			childList: true,
			subtree: true,
			characterData: true,
		})

		if (!isReady()) return
		observer.disconnect()
		resolve()
	})
}

function untilVideoWidth(width: number) {
	return new Promise<void>((resolve) => {
		const video = videoElement()
		function check() {
			if (video.videoWidth !== width) return
			video.removeEventListener('loadedmetadata', check)
			video.removeEventListener('resize', check)
			resolve()
		}

		video.addEventListener('loadedmetadata', check)
		video.addEventListener('resize', check)
		check()
	})
}

function renderLive(props: { widthPx?: number; heightPx?: number; onaddimage?: () => void } = {}) {
	localStorage.setItem(feedRateKey, liveInterval)
	stubRobotClient(new RobotClient())
	return render(Subject, { props: { partID, resourceName, autoplay: true, ...props } })
}

function renderDroppedLiveStream() {
	stageStream({ error: new Error('stream dropped') })
	renderLive()
}

function liveStreamRequestCount() {
	return streamRequests().filter((request) => request.name === resourceName).length
}

async function fitOptions(mode: string) {
	await userEvent.click(optionsFor(mode).getByRole('combobox', { name: 'Fit' }))
	const options = await screen.findAllByRole('option')
	return options.map((option) => option.textContent?.trim())
}

async function renderInPointCloudMode(props: { autoplay?: boolean } = {}) {
	stageProperties(true)
	const result = render(Subject, { props: { partID, resourceName, ...props } })
	await userEvent.click(screen.getByRole('radio', { name: 'Point cloud' }))
	return result
}

function jpegImage(sourceName: string, xmp?: string): PolledImage {
	return {
		sourceName,
		mimeType: 'image/jpeg',
		image: xmp === undefined ? new Uint8Array([1, 2, 3]) : buildJpegWithXmp(xmp),
	}
}

async function decodableJpegWithXmp(xmp: string): Promise<PolledImage> {
	const canvas = new OffscreenCanvas(16, 8)
	canvas.getContext('2d')?.fillRect(0, 0, 16, 8)
	const blob = await canvas.convertToBlob({ type: 'image/jpeg' })
	const jpeg = new Uint8Array(await blob.arrayBuffer())
	const withXmp = buildJpegWithXmp(xmp)
	const xmpSegment = withXmp.subarray(2, -2)
	return {
		sourceName: 'color',
		mimeType: 'image/jpeg',
		image: new Uint8Array([0xff, 0xd8, ...xmpSegment, ...jpeg.subarray(2)]),
	}
}

vi.mock('@viamrobotics/sdk', async (importOriginal) => ({
	...(await importOriginal<typeof import('@viamrobotics/sdk')>()),
	// `StreamResolutionRow` reads and sets the stream's resolution through its own client.
	StreamClient: class {
		async getOptions() {
			return stream.options
		}

		async setOptions(name: string, width: number, height: number) {
			stream.setOptions(name, width, height)
			if (stream.setOptionsFailure) throw stream.setOptionsFailure
		}

		async resetOptions(name: string) {
			stream.resetOptions(name)
		}
	},
}))

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

beforeEach(() => {
	localStorage.setItem(waitToStartFeedKey, 'true')
	stream.options.length = 0
	stream.setOptionsFailure = undefined
})

afterEach(() => {
	for (const key of [
		waitToStartFeedKey,
		waitToStartPointCloudKey,
		pointCloudRateKey,
		feedRateKey,
		imageFitKey,
		pointCloudFitKey,
	]) {
		localStorage.removeItem(key)
	}

	for (const stop of stoppers.splice(0)) stop()
})

describe('CameraControls', () => {
	it('waits for the user to start the feed when the saved preference is off', () => {
		localStorage.setItem(waitToStartFeedKey, 'true')

		render(Subject, { props: { partID, resourceName } })

		expect(screen.getByRole('button', { name: 'Start feed' })).toBeInTheDocument()
		expect(startsAutomatically('Image')).not.toBeChecked()
	})

	it('starts the feed on mount with autoplay while leaving the saved preference off', () => {
		render(Subject, { props: { partID, resourceName, autoplay: true } })

		expect(screen.queryByRole('button', { name: 'Start feed' })).not.toBeInTheDocument()
		expect(startsAutomatically('Image')).not.toBeChecked()
		expect(localStorage.getItem(waitToStartFeedKey)).toBe('true')
	})

	it('starts the feed on mount when no start preference is saved', () => {
		localStorage.removeItem(waitToStartFeedKey)

		render(Subject, { props: { partID, resourceName } })

		expect(screen.queryByRole('button', { name: 'Start feed' })).not.toBeInTheDocument()
		expect(startsAutomatically('Image')).toBeChecked()
		expect(screen.getByLabelText(`${resourceName} stream`)).toBeInTheDocument()
	})

	it('saves a checked Start feed automatically as no longer waiting', async () => {
		render(Subject, { props: { partID, resourceName } })

		await userEvent.click(startsAutomatically('Image'))

		expect(startsAutomatically('Image')).toBeChecked()
		expect(localStorage.getItem(waitToStartFeedKey)).toBe('false')
		expect(screen.queryByRole('button', { name: 'Start feed' })).not.toBeInTheDocument()
	})

	it.each([
		{ answer: 'has not answered', supportsPcd: undefined },
		{ answer: 'reports no point cloud support', supportsPcd: false },
	])('shows no Mode toggle when GetProperties $answer', ({ supportsPcd }) => {
		if (supportsPcd !== undefined) stageProperties(supportsPcd)

		render(Subject, { props: { partID, resourceName } })

		expect(screen.queryByRole('radio', { name: 'Point cloud' })).not.toBeInTheDocument()
		expect(screen.getByRole('group', { name: 'Image' })).toBeInTheDocument()
	})

	it('opens on Image mode when GetProperties reports point cloud support', () => {
		stageProperties(true)

		render(Subject, { props: { partID, resourceName } })

		expect(screen.getByRole('radio', { name: 'Image' })).toBeChecked()
		expect(screen.getByRole('group', { name: 'Image' })).toBeInTheDocument()
	})

	it('keeps Image mode when the pressed Image option is pressed again', async () => {
		stageProperties(true)
		render(Subject, { props: { partID, resourceName } })
		const mode = within(screen.getByRole('radiogroup', { name: 'Mode' }))

		await userEvent.click(mode.getByRole('radio', { name: 'Image' }))

		expect(mode.getByRole('radio', { name: 'Image' })).toBeChecked()
		expect(screen.getByRole('group', { name: 'Image' })).toBeInTheDocument()
	})

	it('returns to the image feed from Point cloud mode', async () => {
		await renderInPointCloudMode()

		await userEvent.click(screen.getByRole('radio', { name: 'Image' }))

		expect(screen.getByRole('group', { name: 'Image' })).toBeInTheDocument()
		expect(screen.queryByRole('group', { name: 'Point cloud' })).not.toBeInTheDocument()
	})

	it('never queries the point cloud in Image mode', () => {
		localStorage.setItem(waitToStartPointCloudKey, 'false')
		stageProperties(true)

		render(Subject, { props: { partID, resourceName } })

		expect(queryRequest('getPointCloud').options.enabled).toBe(false)
	})

	it.each([
		{ mode: 'Image', enabled: true },
		{ mode: 'Point cloud', enabled: false },
	])('asks for the feed images with enabled $enabled in $mode mode', async ({ mode, enabled }) => {
		stageProperties(true)
		render(Subject, { props: { partID, resourceName, autoplay: true } })

		await userEvent.click(screen.getByRole('radio', { name: mode }))

		expect(pickImagesRequest('feed').options.enabled).toBe(enabled)
	})

	it('swaps the feed for the Start point cloud splash and its own checkbox in Point cloud mode', async () => {
		await renderInPointCloudMode()

		expect(screen.getByRole('button', { name: 'Start point cloud' })).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Start feed' })).not.toBeInTheDocument()
		expect(startsAutomatically('Point cloud')).not.toBeChecked()
	})

	it('waits for the user to start the point cloud by default', async () => {
		await renderInPointCloudMode()

		expect(queryRequest('getPointCloud').fetches).toBe(0)
	})

	it('starts the point cloud from its splash', async () => {
		await renderInPointCloudMode()

		await userEvent.click(screen.getByRole('button', { name: 'Start point cloud' }))

		expect(queryRequest('getPointCloud').fetches).toBe(1)
		expect(screen.queryByRole('button', { name: 'Start point cloud' })).not.toBeInTheDocument()
	})

	it('leaves the point cloud preference waiting when it starts from its splash', async () => {
		await renderInPointCloudMode()

		await userEvent.click(screen.getByRole('button', { name: 'Start point cloud' }))

		expect(localStorage.getItem(waitToStartPointCloudKey)).toBe('true')
		expect(startsAutomatically('Point cloud')).not.toBeChecked()
	})

	it('starts the point cloud from its checkbox', async () => {
		await renderInPointCloudMode()

		await userEvent.click(startsAutomatically('Point cloud'))

		expect(queryRequest('getPointCloud').fetches).toBe(1)
	})

	it('saves the point cloud as no longer waiting when its checkbox is ticked', async () => {
		await renderInPointCloudMode()

		await userEvent.click(startsAutomatically('Point cloud'))

		expect(localStorage.getItem(waitToStartPointCloudKey)).toBe('false')
	})

	it('starts the point cloud on entering Point cloud mode when its saved preference is on', async () => {
		localStorage.setItem(waitToStartPointCloudKey, 'false')

		await renderInPointCloudMode()

		expect(screen.queryByRole('button', { name: 'Start point cloud' })).not.toBeInTheDocument()
		expect(queryRequest('getPointCloud').fetches).toBe(1)
	})

	it('offers Live on the feed refresh row', async () => {
		render(Subject, { props: { partID, resourceName } })

		await userEvent.click(optionsFor('Image').getByRole('combobox', { name: 'Updates' }))

		expect(await screen.findByRole('option', { name: RefetchRates.LIVE })).toBeInTheDocument()
	})

	it('offers no Live on the point cloud refresh row', async () => {
		await renderInPointCloudMode()

		await userEvent.click(optionsFor('Point cloud').getByRole('combobox', { name: 'Updates' }))
		await screen.findAllByRole('option')

		expect(screen.queryByRole('option', { name: RefetchRates.LIVE })).not.toBeInTheDocument()
	})

	it('polls the point cloud once a second by default', () => {
		render(Subject, { props: { partID, resourceName } })

		expect(queryRequest('getPointCloud').options.refetchInterval).toBe(1000)
	})

	it('never polls the point cloud faster than once a second', () => {
		localStorage.setItem(pointCloudRateKey, '33.3333')
		render(Subject, { props: { partID, resourceName } })

		expect(queryRequest('getPointCloud').options.refetchInterval).toBe(1000)
	})

	it('opens the cursor tooltip over the video once Mouse position tooltip is ticked', async () => {
		render(Subject, { props: { partID, resourceName, autoplay: true } })
		await userEvent.click(
			optionsFor('Image').getByRole('checkbox', { name: 'Mouse position tooltip' })
		)

		await fireEvent.mouseEnter(videoElement())

		expect(await screen.findByRole('tooltip')).toBeInTheDocument()
	})

	it('opens no cursor tooltip over the video while Mouse position tooltip is clear', async () => {
		render(Subject, { props: { partID, resourceName, autoplay: true } })

		await fireEvent.mouseEnter(videoElement())

		expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
	})

	it("shows the point cloud error in the section's indicator", async () => {
		stageQuery(CameraClient, 'getPointCloud', { error: new Error('no depth sensor') })
		await renderInPointCloudMode()

		await userEvent.click(screen.getByRole('button', { name: 'Start point cloud' }))

		expect(
			controlsSection().getByRole('button', { name: 'Live feed: 1 error, show details' })
		).toBeInTheDocument()

		expect(screen.queryByRole('button', { name: 'Copy error' })).not.toBeInTheDocument()
	})

	it('shows a progress bar while the point cloud loads', async () => {
		await renderInPointCloudMode()

		await userEvent.click(screen.getByRole('button', { name: 'Start point cloud' }))

		expect(controlsSection().getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
	})

	it('draws the point cloud progress bar along the media box top edge', async () => {
		await renderInPointCloudMode()
		await userEvent.click(screen.getByRole('button', { name: 'Start point cloud' }))

		const bar = controlsSection().getByRole('progressbar', { name: 'Loading' })

		expect(bar.getBoundingClientRect().top, "the bar starts at the media box's top edge").toBe(
			mediaBox().getBoundingClientRect().top
		)

		expect(bar.getBoundingClientRect().height).toBeLessThan(
			mediaBox().getBoundingClientRect().height
		)
	})

	it.each([
		{ splash: 'the Image feed', reason: 'Press Start feed first.', mode: 'Image' },
		{ splash: 'the point cloud', reason: 'Press Start point cloud first.', mode: 'Point cloud' },
	])('disables Screenshot and Picture-in-picture on $splash splash', async ({ mode, reason }) => {
		if (mode === 'Point cloud') {
			await renderInPointCloudMode()
		} else {
			render(Subject, { props: { partID, resourceName } })
		}

		const screenshot = optionsFor(mode).getByRole('button', { name: 'Screenshot' })
		expect(screenshot).toBeDisabled()
		expect(screenshot).not.toHaveAttribute('disabled')
		expect(screenshot).not.toHaveAttribute('aria-busy')
		expect(screenshot).toHaveAccessibleDescription(reason)
		expect(optionsFor(mode).getByRole('button', { name: 'Picture-in-picture' })).toBeDisabled()
	})

	it('reports a Screenshot with no frame yet to the section indicator', async () => {
		render(Subject, { props: { partID, resourceName, autoplay: true } })

		await userEvent.click(optionsFor('Image').getByRole('button', { name: /screenshot/iu }))

		const indicator = await controlsSection().findByRole('button', {
			name: 'Live feed: 1 error, show details',
		})

		await fireEvent.click(indicator)
		expect(
			screen.getByText(`Error: GetImages returned no image for ${resourceName}`)
		).toBeInTheDocument()

		expect(screen.queryByRole('button', { name: 'Copy error' })).not.toBeInTheDocument()
	})

	it("shows a refused picture-in-picture request in the section's indicator", async () => {
		vi.spyOn(HTMLMediaElement.prototype, 'readyState', 'get').mockReturnValue(
			HTMLMediaElement.HAVE_METADATA
		)

		vi.spyOn(HTMLVideoElement.prototype, 'requestPictureInPicture').mockRejectedValue(
			new Error('pip denied')
		)

		render(Subject, { props: { partID, resourceName, autoplay: true } })

		await userEvent.click(optionsFor('Image').getByRole('button', { name: /picture-in-picture/iu }))

		const indicator = await controlsSection().findByRole('button', {
			name: 'Live feed: 1 error, show details',
		})

		await fireEvent.click(indicator)
		expect(screen.getByText('Error: pip denied')).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Copy error' })).not.toBeInTheDocument()
	})

	it('counts a failed GetImages poll in the section indicator', async () => {
		stageQuery(CameraClient, 'getImages', { error: new Error('camera offline') })

		render(Subject, { props: { partID, resourceName, autoplay: true } })

		expect(
			await controlsSection().findByRole('button', {
				name: 'Live feed: 1 error, show details',
			})
		).toBeInTheDocument()
	})

	it('draws no error text over the feed for a failed GetImages poll', async () => {
		stageQuery(CameraClient, 'getImages', { error: new Error('camera offline') })

		render(Subject, { props: { partID, resourceName, autoplay: true } })

		await controlsSection().findByRole('button', { name: 'Live feed: 1 error, show details' })
		expect(screen.queryByText('Error: camera offline')).not.toBeInTheDocument()
	})

	it('shows the errors indicator in the section aside', () => {
		render(Subject, { props: { partID, resourceName } })

		expect(
			controlsSection().getByRole('button', { name: 'Live feed: No errors' })
		).toBeInTheDocument()
	})

	it('keeps the Live feed title in Point cloud mode', async () => {
		await renderInPointCloudMode()

		expect(screen.getByRole('heading', { name: 'Live feed' })).toBeInTheDocument()
		expect(screen.queryByRole('heading', { name: 'GetPointCloud' })).not.toBeInTheDocument()
	})

	it('draws Resolution with Reset and Execute while Live', () => {
		renderLive()

		const feed = optionsFor('Image')
		expect(feed.getByRole('combobox', { name: 'Resolution (width x height)' })).toBeInTheDocument()
		expect(feed.getByRole('button', { name: 'Reset' })).toBeInTheDocument()
		expect(feed.getByRole('button', { name: 'Execute' })).toBeInTheDocument()
		expect(screen.queryByRole('heading', { name: 'SetStreamOptions' })).not.toBeInTheDocument()
	})

	it('counts a dropped Live stream in the section indicator', async () => {
		renderDroppedLiveStream()

		expect(
			await controlsSection().findByRole('button', {
				name: 'Live feed: 1 error, show details',
			})
		).toBeInTheDocument()
	})

	it('draws no error text over the feed for a dropped Live stream', async () => {
		renderDroppedLiveStream()

		await controlsSection().findByRole('button', { name: 'Live feed: 1 error, show details' })
		expect(screen.queryByText('Error: stream dropped')).not.toBeInTheDocument()
	})

	it('returns the Start feed splash after a dropped Live stream', async () => {
		renderDroppedLiveStream()

		expect(await screen.findByRole('button', { name: 'Start feed' })).toBeInTheDocument()
	})

	it('restarts the Live stream from Start feed after it drops', async () => {
		renderDroppedLiveStream()
		const startFeed = await screen.findByRole('button', { name: 'Start feed' })
		stageStream({})

		await userEvent.click(startFeed)

		await vi.waitFor(() => {
			expect(liveStreamRequestCount(), 'the restart opens the stream again').toBe(2)
		})

		expect(screen.queryByRole('button', { name: 'Start feed' })).not.toBeInTheDocument()
	})

	it('clears the held stream error when Start feed restarts the Live stream', async () => {
		renderDroppedLiveStream()
		await controlsSection().findByRole('button', { name: 'Live feed: 1 error, show details' })
		stageStream({})

		await userEvent.click(await screen.findByRole('button', { name: 'Start feed' }))

		expect(
			await controlsSection().findByRole('button', { name: 'Live feed: No errors' })
		).toBeInTheDocument()
	})

	it('hides Resolution while the feed polls', () => {
		render(Subject, { props: { partID, resourceName, autoplay: true } })

		expect(
			optionsFor('Image').queryByRole('combobox', { name: 'Resolution (width x height)' })
		).not.toBeInTheDocument()
	})

	it('puts the actions before Start feed automatically once the point cloud runs', async () => {
		localStorage.setItem(waitToStartPointCloudKey, 'false')
		stageQuery(CameraClient, 'getPointCloud', { data: new TextEncoder().encode(pcd) })

		await renderInPointCloudMode()

		const checkbox = startsAutomatically('Point cloud')
		const screenshot = optionsFor('Point cloud').getByRole('button', { name: 'Screenshot' })
		expect(
			screenshot.compareDocumentPosition(checkbox) & Node.DOCUMENT_POSITION_FOLLOWING,
			'Screenshot precedes the checkbox'
		).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
	})

	it("keeps the options button clear of the point cloud scene's own controls", async () => {
		localStorage.setItem(waitToStartPointCloudKey, 'false')
		stageQuery(CameraClient, 'getPointCloud', { data: new TextEncoder().encode(pcd) })
		await renderInPointCloudMode()
		await untilDrawn(() => visualizerViewGizmo() !== null)
		await screen.findByRole('spinbutton', { name: /point size/iu })
		const button = frameOptionsButton(resourceName)
		const { left, top, width, height } = button.getBoundingClientRect()

		const topmost = document.elementFromPoint(left + width / 2, top + height / 2)

		expect(button.contains(topmost)).toBe(true)
	})

	it('returns to the Start point cloud splash when the running point cloud is stopped from its options checkbox', async () => {
		localStorage.setItem(waitToStartPointCloudKey, 'false')
		stageQuery(CameraClient, 'getPointCloud', { data: new TextEncoder().encode(pcd) })
		await renderInPointCloudMode()

		await userEvent.click(startsAutomatically('Point cloud'))

		expect(await screen.findByRole('button', { name: 'Start point cloud' })).toBeInTheDocument()
	})

	it('offers every fit for the image feed', async () => {
		render(Subject, { props: { partID, resourceName } })

		expect(await fitOptions('Image')).toEqual(['Keep ratio', 'Fit', 'Stretch', 'Crop to fill'])
	})

	it.each([
		{ state: 'on its splash', waitsToStart: 'true' },
		{ state: 'once it runs', waitsToStart: 'false' },
	])('offers Keep ratio and Fit only for a point cloud view $state', async ({ waitsToStart }) => {
		localStorage.setItem(waitToStartPointCloudKey, waitsToStart)
		await renderInPointCloudMode()

		expect(await fitOptions('Point cloud')).toEqual(['Keep ratio', 'Fit'])
	})

	it('keeps the point cloud fit apart from the image fit', async () => {
		stageProperties(true)
		const first = render(Subject, { props: { partID, resourceName } })
		await userEvent.click(optionsFor('Image').getByRole('combobox', { name: 'Fit' }))
		await userEvent.click(await screen.findByRole('option', { name: 'Stretch' }))
		await userEvent.click(screen.getByRole('radio', { name: 'Point cloud' }))
		await userEvent.click(optionsFor('Point cloud').getByRole('combobox', { name: 'Fit' }))
		await userEvent.click(await screen.findByRole('option', { name: 'Fit' }))
		first.unmount()

		render(Subject, { props: { partID, resourceName } })

		expect(optionsFor('Image').getByRole('combobox', { name: 'Fit' })).toHaveTextContent('Stretch')
		await userEvent.click(screen.getByRole('radio', { name: 'Point cloud' }))
		expect(optionsFor('Point cloud').getByRole('combobox', { name: 'Fit' })).toHaveTextContent(
			'Fit'
		)
	})

	it.each([
		{ fit: 'keep-ratio', objectFit: 'contain' },
		{ fit: 'fit', objectFit: 'contain' },
		{ fit: 'stretch', objectFit: 'fill' },
		{ fit: 'crop', objectFit: 'cover' },
	])(
		'draws the video at object-fit $objectFit under the saved $fit, which the cursor tooltip reads',
		({ fit, objectFit }) => {
			localStorage.setItem(imageFitKey, JSON.stringify(fit))

			render(Subject, { props: { partID, resourceName, autoplay: true } })

			expect(getComputedStyle(videoElement()).objectFit).toBe(objectFit)
		}
	)

	it.each([
		{ name: 'both sizes given', widthPx: 640, heightPx: 480, ratio: 640 / 480, label: '640 / 480' },
		{ name: 'no sizes', widthPx: undefined, heightPx: undefined, ratio: 16 / 9, label: '16 / 9' },
		{ name: 'a width of 0', widthPx: 0, heightPx: 480, ratio: 16 / 9, label: '16 / 9' },
		{ name: 'a negative height', widthPx: 640, heightPx: -480, ratio: 16 / 9, label: '16 / 9' },
		{
			name: 'a width that is not a number',
			widthPx: Number.NaN,
			heightPx: 480,
			ratio: 16 / 9,
			label: '16 / 9',
		},
		{ name: 'only a width', widthPx: 640, heightPx: undefined, ratio: 16 / 9, label: '16 / 9' },
	])(
		'holds the feed at $label before the first frame given $name',
		({ widthPx, heightPx, ratio }) => {
			render(Subject, { props: { partID, resourceName, widthPx, heightPx } })

			expect(mediaBoxRatio()).toBeCloseTo(ratio, 2)
		}
	)

	it('replaces the configured ratio with the ratio of the first frame', async () => {
		stageStream({ mediaStream: playingStreamNamed(resourceName, 200, 100) })
		renderLive({ widthPx: 640, heightPx: 480 })

		await untilDrawn(() => Math.abs(mediaBoxRatio() - 2) < 0.005)

		expect(mediaBoxRatio(), 'the 200 x 100 frame replaces the configured 640 x 480').toBeCloseTo(
			2,
			2
		)
	})

	it('shows the frame rate once the Live feed presents frames', async () => {
		stageStream({ mediaStream: playingStreamNamed(resourceName, 64, 48) })
		renderLive()

		await untilDrawn(() => screen.queryByText(/^\d+\.\dfps$/u) !== null)

		expect(screen.getByText(/^\d+\.\dfps$/u)).toBeInTheDocument()
	})

	it('seeds the image fit from defaultFit', () => {
		render(Subject, { props: { partID, resourceName, defaultFit: 'crop' } })

		expect(optionsFor('Image').getByRole('combobox', { name: 'Fit' })).toHaveTextContent(
			'Crop to fill'
		)
	})

	it.each([
		{ name: 'no defaultFit', defaultFit: undefined },
		{ name: 'a defaultFit from config that is not a fit', defaultFit: unrecognizedFitFromConfig },
	])('opens on Keep ratio with $name', ({ defaultFit }) => {
		render(Subject, { props: { partID, resourceName, defaultFit } })

		expect(optionsFor('Image').getByRole('combobox', { name: 'Fit' })).toHaveTextContent(
			'Keep ratio'
		)
	})

	it('hides Add to dataset when the app provides no dataset context', () => {
		render(Subject, { props: { partID, resourceName, autoplay: true } })

		expect(
			optionsFor('Image').queryByRole('button', { name: 'Add to dataset' })
		).not.toBeInTheDocument()
	})

	it('names the point cloud and getPointCloud in the Add to dataset dialog', async () => {
		localStorage.setItem(waitToStartPointCloudKey, 'false')
		const form = createRawSnippet<[DatasetFormProps]>(() => ({
			render: () => '<p>Host form</p>',
		}))

		stageProperties(true)
		stageQuery(CameraClient, 'getPointCloud', { data: new TextEncoder().encode(pcd) })
		render(Subject, {
			props: { partID, resourceName, datasetForm: { form, onconfirm: async () => {} } },
		})

		await userEvent.click(screen.getByRole('radio', { name: 'Point cloud' }))

		await userEvent.click(optionsFor('Point cloud').getByRole('button', { name: 'Add to dataset' }))

		const dialog = await screen.findByRole('dialog')

		expect(dialog.textContent).toContain(`${resourceName} · getPointCloud`)
	})

	it("adds the selected source's own image to the dataset as a getImages capture", async () => {
		stageImages([
			{ sourceName: 'color', mimeType: 'image/jpeg', image: new Uint8Array([1, 2, 3]) },
			{ sourceName: 'depth', mimeType: 'image/png', image: new Uint8Array([4, 5]) },
		])

		const onaddimage = vi.fn()
		render(Subject, { props: { partID, resourceName, autoplay: true, onaddimage } })
		await userEvent.click(optionsFor('Image').getByRole('combobox', { name: 'Source' }))
		await userEvent.click(await screen.findByRole('option', { name: 'depth' }))
		await userEvent.click(optionsFor('Image').getByRole('button', { name: 'Add to dataset' }))
		const confirm = await screen.findByRole('button', { name: 'Add' })
		await expect.poll(() => confirm).not.toBeDisabled()

		await userEvent.click(confirm)

		expect(onaddimage).toHaveBeenCalledWith(
			expect.objectContaining({
				binaryData: new Uint8Array([4, 5]),
				mimeType: 'image/png',
				componentName: resourceName,
				methodName: 'getImages',
			})
		)
	})

	it('adds a copy of the Live video frame to the dataset', async () => {
		stageStream({ mediaStream: playingStreamNamed(resourceName, 64, 48) })
		const onaddimage = vi.fn()
		renderLive({ onaddimage })
		await untilVideoWidth(64)
		await userEvent.click(optionsFor('Image').getByRole('button', { name: 'Add to dataset' }))
		const confirm = await screen.findByRole('button', { name: 'Add' })
		await untilDrawn(() => confirm.getAttribute('aria-disabled') !== 'true')

		await userEvent.click(confirm)

		expect(onaddimage).toHaveBeenCalledWith(
			expect.objectContaining({
				mimeType: 'image/png',
				componentName: resourceName,
				methodName: 'getImages',
			})
		)
	})

	it('previews a depth frame in the dataset dialog as the decoded image', async () => {
		stageImages([
			{
				sourceName: 'depth',
				mimeType: VIAM_DEPTH_MIME_TYPE,
				image: encodeDepthFrame(2, 1, [100, 200]),
			},
		])

		render(Subject, { props: { partID, resourceName, autoplay: true, onaddimage: vi.fn() } })

		await userEvent.click(optionsFor('Image').getByRole('button', { name: 'Add to dataset' }))

		const preview = await screen.findByRole('img', {
			name: `Preview of the capture from ${resourceName}`,
		})

		if (!(preview instanceof HTMLImageElement)) throw new Error('the preview is not an image')
		await expect
			.poll(() => preview.naturalWidth, {
				message: 'the preview decodes to the 2 px wide depth map',
			})
			.toBe(2)
	})

	it('adds the depth frame bytes to the dataset, not their preview', async () => {
		const image = encodeDepthFrame(2, 1, [100, 200])
		stageImages([{ sourceName: 'depth', mimeType: VIAM_DEPTH_MIME_TYPE, image }])
		const onaddimage = vi.fn()
		render(Subject, { props: { partID, resourceName, autoplay: true, onaddimage } })
		await userEvent.click(optionsFor('Image').getByRole('button', { name: 'Add to dataset' }))
		const confirm = await screen.findByRole('button', { name: 'Add' })
		await expect.poll(() => confirm).not.toBeDisabled()

		await userEvent.click(confirm)

		expect(onaddimage).toHaveBeenCalledWith(
			expect.objectContaining({ binaryData: image, mimeType: VIAM_DEPTH_MIME_TYPE })
		)
	})
})

describe('CameraControls panorama toggle', () => {
	it.each([
		{
			image: 'a full-sphere image',
			xmp: equirectangularXmp,
			offered: 'Display as 360°',
			notOffered: 'Display as panorama',
		},
		{
			image: 'a cropped GPano image',
			xmp: gpanoXmp,
			offered: 'Display as panorama',
			notOffered: 'Display as 360°',
		},
	])('offers $offered for $image', ({ xmp, offered, notOffered }) => {
		stageImages([jpegImage('color', xmp)])

		render(Subject, { props: { partID, resourceName, autoplay: true } })

		expect(optionsFor('Image').getByRole('checkbox', { name: offered })).not.toBeChecked()
		expect(
			optionsFor('Image').queryByRole('checkbox', { name: notOffered })
		).not.toBeInTheDocument()
	})

	it('offers no panorama toggle for an image without XMP', () => {
		stageImages([jpegImage('color')])

		render(Subject, { props: { partID, resourceName, autoplay: true } })

		expect(
			optionsFor('Image').queryByRole('checkbox', { name: /Display as/u })
		).not.toBeInTheDocument()
	})

	it('offers the panorama toggle while Live from the single frame it probes', () => {
		stageImages([jpegImage('color', gpanoXmp)])

		renderLive()

		expect(
			optionsFor('Image').getByRole('checkbox', { name: 'Display as panorama' })
		).not.toBeChecked()
	})

	it('swaps the video for the 360 view when the toggle is checked', async () => {
		stageImages([await decodableJpegWithXmp(equirectangularXmp)])
		render(Subject, { props: { partID, resourceName, autoplay: true } })

		await userEvent.click(optionsFor('Image').getByRole('checkbox', { name: 'Display as 360°' }))

		expect(screen.getByRole('img', { name: `${resourceName} 360 view` })).toBeInTheDocument()
		expect(screen.queryByLabelText(`${resourceName} stream`)).not.toBeInTheDocument()
	})

	it('swaps the 360 view back for the video when the toggle is cleared', async () => {
		stageImages([await decodableJpegWithXmp(equirectangularXmp)])
		render(Subject, { props: { partID, resourceName, autoplay: true } })
		const toggle = optionsFor('Image').getByRole('checkbox', { name: 'Display as 360°' })
		await userEvent.click(toggle)
		expect(toggle, 'the toggle is ticked').toBeChecked()

		await userEvent.click(toggle)

		expect(screen.getByLabelText(`${resourceName} stream`)).toBeInTheDocument()
		expect(screen.queryByRole('img', { name: `${resourceName} 360 view` })).not.toBeInTheDocument()
	})
})

describe('CameraControls sources', () => {
	beforeEach(() => {
		stageImages([jpegImage('color'), jpegImage('depth')])
	})

	it('opens on the first source', () => {
		render(Subject, { props: { partID, resourceName, autoplay: true } })

		expect(optionsFor('Image').getByRole('combobox', { name: 'Source' })).toHaveTextContent('color')
	})

	it('draws Source first in the options panel and the refresh row last', () => {
		render(Subject, { props: { partID, resourceName, autoplay: true } })

		const frame = optionsFor('Image')
		const source = frame.getByRole('combobox', { name: 'Source' })
		const screenshot = frame.getByRole('button', { name: 'Screenshot' })
		const startAutomatically = frame.getByRole('checkbox', { name: 'Start feed automatically' })
		const updates = frame.getByRole('combobox', { name: 'Updates' })

		expect(follows(source, screenshot)).toBe(true)
		expect(follows(screenshot, startAutomatically)).toBe(true)
		expect(follows(startAutomatically, updates)).toBe(true)
	})

	it('lists every source', async () => {
		render(Subject, { props: { partID, resourceName, autoplay: true } })

		await userEvent.click(optionsFor('Image').getByRole('combobox', { name: 'Source' }))

		const options = await screen.findAllByRole('option')
		expect(options.map((option) => option.textContent?.trim())).toEqual(['color', 'depth'])
	})

	it('shows the source picked', async () => {
		render(Subject, { props: { partID, resourceName, autoplay: true } })
		await userEvent.click(optionsFor('Image').getByRole('combobox', { name: 'Source' }))

		await userEvent.click(await screen.findByRole('option', { name: 'depth' }))

		expect(optionsFor('Image').getByRole('combobox', { name: 'Source' })).toHaveTextContent('depth')
	})

	it('narrows the GetImages request to the source picked', async () => {
		render(Subject, { props: { partID, resourceName, autoplay: true } })
		expect(pickImagesRequest('feed').args, 'the first source is requested first').toEqual([
			['color'],
		])

		await userEvent.click(optionsFor('Image').getByRole('combobox', { name: 'Source' }))

		await userEvent.click(await screen.findByRole('option', { name: 'depth' }))

		expect(pickImagesRequest('feed').args).toEqual([['depth']])
	})

	it('keeps listing every source once the responses hold only the picked one', async () => {
		render(Subject, { props: { partID, resourceName, autoplay: true } })
		await userEvent.click(optionsFor('Image').getByRole('combobox', { name: 'Source' }))
		await userEvent.click(await screen.findByRole('option', { name: 'depth' }))
		stageImages([jpegImage('depth')])

		await userEvent.click(optionsFor('Image').getByRole('combobox', { name: 'Source' }))

		const options = await screen.findAllByRole('option')
		expect(options.map((option) => option.textContent?.trim())).toEqual(['color', 'depth'])
	})

	it('hides the Source select while Live, which has one stream', () => {
		renderLive()

		expect(optionsFor('Image').queryByRole('combobox', { name: 'Source' })).not.toBeInTheDocument()
	})

	it('hides the Source select until the camera lists a source', () => {
		stageQuery(CameraClient, 'getImages', {})

		render(Subject, { props: { partID, resourceName, autoplay: true } })

		expect(optionsFor('Image').queryByRole('combobox', { name: 'Source' })).not.toBeInTheDocument()
	})
})

describe('CameraControls stream resolution', () => {
	it('says why the Resolution select is disabled when the camera has no options', () => {
		renderLive()

		expect(resolutionSelect()).toHaveAccessibleDescription(
			expect.stringContaining('The camera returned no resolution options.')
		)

		expect(resolutionSelect()).toHaveAttribute('aria-disabled', 'true')
		expect(resolutionSelect()).not.toHaveAttribute('disabled')
	})

	it('enables the Resolution select once the stream returns options', async () => {
		stream.options.push({ width: 1280, height: 720 }, { width: 640, height: 480 })
		renderLive()

		await vi.waitFor(() => {
			expect(resolutionSelect()).toBeEnabled()
		})

		expect(resolutionSelect()).toHaveAccessibleDescription(
			'Execute sets the stream to the picked size. Reset returns it to the default.'
		)
	})

	it('opens on the first option the stream returns', async () => {
		stream.options.push({ width: 1280, height: 720 }, { width: 640, height: 480 })
		renderLive()

		await vi.waitFor(() => {
			expect(resolutionSelect()).toHaveTextContent('1280 x 720')
		})
	})

	it('lists the options the stream returns', async () => {
		stream.options.push({ width: 1280, height: 720 }, { width: 640, height: 480 })
		renderLive()
		await vi.waitFor(() => {
			expect(resolutionSelect()).toBeEnabled()
		})

		await userEvent.click(resolutionSelect())

		const options = await screen.findAllByRole('option')
		expect(options.map((option) => option.textContent?.trim())).toEqual(['1280 x 720', '640 x 480'])
	})

	it('sends the picked option on Execute', async () => {
		stream.options.push({ width: 1280, height: 720 }, { width: 640, height: 480 })
		renderLive()
		await vi.waitFor(() => {
			expect(resolutionSelect()).toBeEnabled()
		})

		await userEvent.click(resolutionSelect())
		await userEvent.click(await screen.findByRole('option', { name: '640 x 480' }))

		await userEvent.click(optionsFor('Image').getByRole('button', { name: 'Execute' }))

		await vi.waitFor(() => {
			expect(stream.setOptions).toHaveBeenCalledWith(resourceName, 640, 480)
		})
	})

	it('returns the stream to its default resolution on Reset', async () => {
		renderLive()

		await userEvent.click(optionsFor('Image').getByRole('button', { name: 'Reset' }))

		await vi.waitFor(() => {
			expect(stream.resetOptions).toHaveBeenCalledWith(resourceName)
		})
	})

	it("reports a failed Execute in the section's indicator", async () => {
		stream.options.push({ width: 1280, height: 720 })
		stream.setOptionsFailure = new Error('resolution refused')
		renderLive()
		await vi.waitFor(() => {
			expect(resolutionSelect()).toBeEnabled()
		})

		await userEvent.click(optionsFor('Image').getByRole('button', { name: 'Execute' }))

		expect(
			await controlsSection().findByRole('button', {
				name: 'Live feed: 1 error, show details',
			})
		).toBeInTheDocument()
	})
})

describe('CameraControls screenshot', () => {
	beforeEach(() => {
		blobs = new Map()
		vi.spyOn(URL, 'createObjectURL').mockImplementation((object) => {
			const url = `blob:screenshot-${blobs.size}`
			if (object instanceof Blob) blobs.set(url, object)
			return url
		})

		vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
		downloadedUrls = []
		const { promise, resolve } = Promise.withResolvers<void>()
		downloaded = promise
		download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
			this: HTMLAnchorElement
		) {
			downloadedUrls.push(this.href)
			resolve()
		})
	})

	it('saves the polled frame on screen in its own format', async () => {
		stageImages([jpegImage('color')])
		render(Subject, { props: { partID, resourceName, autoplay: true } })

		await userEvent.click(optionsFor('Image').getByRole('button', { name: 'Screenshot' }))

		await downloaded
		expect(download).toHaveBeenCalledTimes(1)
		expect(await savedFile()).toEqual({ type: 'image/jpeg', bytes: [1, 2, 3] })
	})

	it('saves a polled frame with no mime type as a JPEG', async () => {
		stageImages([{ sourceName: 'color', mimeType: '', image: new Uint8Array([1, 2, 3]) }])
		render(Subject, { props: { partID, resourceName, autoplay: true } })

		await userEvent.click(optionsFor('Image').getByRole('button', { name: 'Screenshot' }))

		await downloaded
		expect(download).toHaveBeenCalledTimes(1)
		expect(await savedFile()).toEqual({ type: 'image/jpeg', bytes: [1, 2, 3] })
	})

	it('saves a polled Viam depth frame as the decoded PNG', async () => {
		stageImages([
			{
				sourceName: 'depth',
				mimeType: VIAM_DEPTH_MIME_TYPE,
				image: encodeDepthFrame(2, 1, [100, 200]),
			},
		])

		render(Subject, { props: { partID, resourceName, autoplay: true } })

		await userEvent.click(optionsFor('Image').getByRole('button', { name: 'Screenshot' }))

		await downloaded
		expect(download).toHaveBeenCalledTimes(1)
		const file = await savedFile()
		expect(file.type).toBe('image/png')
		expect(file.bytes.slice(0, 4)).toEqual(pngSignature)
		expect(await savedImageSize()).toEqual({ width: 2, height: 1 })
	})

	it('saves a copy of the live video frame while Live', async () => {
		stageStream({ mediaStream: playingStreamNamed(resourceName, 64, 48) })
		renderLive()
		await untilVideoWidth(64)

		await userEvent.click(optionsFor('Image').getByRole('button', { name: 'Screenshot' }))

		await downloaded
		expect(download).toHaveBeenCalledTimes(1)
		const file = await savedFile()
		expect(file.type).toBe('image/png')
		expect(file.bytes.slice(0, 4)).toEqual(pngSignature)
		expect(await savedImageSize()).toEqual({ width: 64, height: 48 })
	})

	it('says Screenshot failed when the live video has no frame to copy', async () => {
		renderLive()

		await userEvent.click(optionsFor('Image').getByRole('button', { name: 'Screenshot' }))

		await vi.waitFor(() => expect(statusLine()).toHaveTextContent('Screenshot failed'))
		expect(download).not.toHaveBeenCalled()
	})

	it('saves the frame a live 360 export fetches in its own format', async () => {
		stageImages([jpegImage('color', equirectangularXmp)])
		renderLive()
		await userEvent.click(optionsFor('Image').getByRole('checkbox', { name: 'Display as 360°' }))

		await userEvent.click(optionsFor('Image').getByRole('button', { name: 'Screenshot' }))

		await downloaded
		expect(download).toHaveBeenCalledTimes(1)
		const file = await savedFile()
		expect(file.type).toBe('image/jpeg')
		expect(file.bytes.slice(0, 2)).toEqual([0xff, 0xd8])
		expect(pickImagesRequest('export').fetches, 'the export fetched its own frame').toBe(1)
	})

	it('reports a failed live 360 export in the section indicator', async () => {
		stageImages([jpegImage('color', equirectangularXmp)])
		holdRefetches('getImages')
		renderLive()
		await userEvent.click(optionsFor('Image').getByRole('checkbox', { name: 'Display as 360°' }))

		await userEvent.click(optionsFor('Image').getByRole('button', { name: 'Screenshot' }))
		await refetchCall('getImages').reject(
			new Error(`GetImages returned no image for ${resourceName}`)
		)

		const indicator = await controlsSection().findByRole('button', {
			name: 'Live feed: 1 error, show details',
		})

		await fireEvent.click(indicator)
		expect(
			screen.getByText(`Error: GetImages returned no image for ${resourceName}`)
		).toBeInTheDocument()

		expect(download).not.toHaveBeenCalled()
	})
})

describe('CameraControls in a pane', () => {
	it('fits the Resolution row and the panorama toggle of a Live feed in the options panel', async () => {
		localStorage.setItem(feedRateKey, liveInterval)
		stubRobotClient(new RobotClient())
		stream.options.push({ width: 1280, height: 720 })
		stageImages([jpegImage('color', gpanoXmp)])
		await renderInPane<AutoplayState>(Subject, {
			props: { autoplay: true },
			partID,
			resourceName,
		})

		const panel = openFrameOptions(resourceName)

		await within(panel).findByRole('checkbox', { name: 'Display as panorama' })
		await vi.waitFor(() => {
			expect(
				within(panel).getByRole('combobox', { name: 'Resolution (width x height)' })
			).toHaveTextContent('1280 x 720')
		})

		expectOptionsFitPanel(panel)
	})

	it('keeps the Mode toggle and the point cloud splash inside the pane', async () => {
		stageProperties(true)
		const { pane, root } = await renderInPane(Subject, { partID, resourceName })

		await userEvent.click(within(pane).getByRole('radio', { name: 'Point cloud' }))

		expect(
			await within(pane).findByRole('button', { name: 'Start point cloud' })
		).toBeInTheDocument()

		expectWithinPane(pane, root)
	})

	it('fits the Source select and the panorama toggle in the options panel', async () => {
		stageImages([jpegImage('color', gpanoXmp), jpegImage('depth', gpanoXmp)])
		await renderInPane<AutoplayState>(Subject, {
			props: { autoplay: true },
			partID,
			resourceName,
		})

		const panel = openFrameOptions(resourceName)

		expect(await within(panel).findByRole('combobox', { name: 'Source' })).toBeInTheDocument()
		expect(within(panel).getByRole('checkbox', { name: 'Display as panorama' })).toBeInTheDocument()
		expectOptionsFitPanel(panel)
	})

	it("sizes the video to its container's width as the container resizes", async () => {
		localStorage.setItem(waitToStartFeedKey, 'false')
		const { pane } = await renderInPane(Subject, { partID, resourceName })
		const video = videoElement()
		function widthBeyondPane() {
			return video.getBoundingClientRect().width - pane.getBoundingClientRect().width
		}

		await expect
			.poll(widthBeyondPane, { message: 'the video fills the pane before it resizes' })
			.toBe(0)

		const widthBeforeResize = video.getBoundingClientRect().width

		pane.style.width = `${widthBeforeResize + 160}px`

		await expect
			.poll(widthBeyondPane, { message: 'the video follows the pane to its new width' })
			.toBe(0)

		expect(video.getBoundingClientRect().width, 'the video grew with the pane').toBeGreaterThan(
			widthBeforeResize
		)
	})
})
