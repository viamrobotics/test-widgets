import type { ImageData } from '#lib/add-image-to-dataset.js'

import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { CameraClient, commonApi } from '@viamrobotics/sdk'
import {
	holdRefetches,
	queryRequest,
	refetchCall,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../GetImagesWidget.svelte'
import Host from './__fixtures__/GetWidgetHost.svelte'

vi.mock('@viamrobotics/svelte-sdk', async () => ({
	...(await import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')),
	createStreamClient: vi.fn(),
}))

type ImagesResponse = Awaited<ReturnType<CameraClient['getImages']>>

const COLOR_BYTES = new Uint8Array([1, 2, 3])
const DEPTH_BYTES = new Uint8Array([4, 5, 6, 7])
const VIAM_DEPTH_MIME_TYPE = 'image/vnd.viam.dep'

const timestampOf = (date: Date) => {
	const { capturedAt } = new commonApi.ResponseMetadata({
		capturedAt: { seconds: BigInt(date.getTime() / 1000), nanos: 0 },
	})
	if (capturedAt === undefined) throw new Error('ResponseMetadata dropped its capture time')
	return capturedAt
}

const CAPTURED_AT = new Date(2026, 10, 19, 14, 2, 11)

const twoSourceResponse = (): ImagesResponse => ({
	images: [
		{ sourceName: 'color', mimeType: 'image/jpeg', image: COLOR_BYTES },
		{ sourceName: 'depth', mimeType: 'image/png', image: DEPTH_BYTES },
	],
	metadata: { capturedAt: timestampOf(CAPTURED_AT) },
})

const singleResponse = (
	sourceName: string,
	mimeType: string,
	image: Uint8Array
): ImagesResponse => ({
	images: [{ sourceName, mimeType, image }],
	metadata: { capturedAt: timestampOf(CAPTURED_AT) },
})

const stageImages = (data: ImagesResponse) => {
	stageQuery(CameraClient, 'getImages', { data })
}

const encodeDepthFrame = (width: number, height: number, depths: number[]): Uint8Array => {
	const bytes = new Uint8Array(24 + depths.length * 2)
	const view = new DataView(bytes.buffer)
	view.setBigUint64(0, 0x44_45_50_54_48_4d_41_50n, false)
	view.setBigUint64(8, BigInt(width), false)
	view.setBigUint64(16, BigInt(height), false)
	for (const [index, depth] of depths.entries()) {
		view.setUint16(24 + index * 2, depth, false)
	}
	return bytes
}

const encodePng = async (width: number, height: number): Promise<Uint8Array> => {
	const canvas = document.createElement('canvas')
	canvas.width = width
	canvas.height = height
	const blob = await new Promise<Blob | null>((resolve) => {
		canvas.toBlob(resolve, 'image/png')
	})
	if (!blob) throw new Error('The canvas drew no PNG')
	return new Uint8Array(await blob.arrayBuffer())
}

const BUSY_REASON = 'Wait for the images in flight to finish.'

const getImages = () => userEvent.click(screen.getByRole('button', { name: 'Get images' }))

const renderWithFetchInFlight = async () => {
	stageImages(twoSourceResponse())
	render(Host, { props: { widget: Subject } })
	await getImages()
	await screen.findByRole('group', { name: 'GetImages color' })
	holdRefetches('getImages')
	await getImages()
}

const frameBox = (frame: HTMLElement) => {
	const box = frame.querySelector<HTMLElement>('[style*="aspect-ratio"]')
	if (!box) throw new Error('The frame drew no media box')
	return box
}

describe('Camera GetImages widget', () => {
	it('fetches nothing before Get images is pressed', () => {
		stageImages(twoSourceResponse())

		render(Host, { props: { widget: Subject } })

		expect(queryRequest('getImages').fetches).toBe(0)
	})

	it('says no images were fetched before the first response', () => {
		render(Host, { props: { widget: Subject } })

		expect(screen.getByText('No images yet. Press Get images to fetch them.')).toBeInTheDocument()
		expect(screen.queryByRole('group', { name: /^GetImages / })).not.toBeInTheDocument()
	})

	it('draws one frame per returned image with its metadata line', async () => {
		stageImages(twoSourceResponse())
		render(Host, { props: { widget: Subject } })

		await getImages()

		expect(await screen.findByRole('group', { name: 'GetImages color' })).toBeInTheDocument()
		expect(screen.getByRole('group', { name: 'GetImages depth' })).toBeInTheDocument()
		expect(screen.getByText('color · image/jpeg · 2026-11-19 14:02:11')).toBeInTheDocument()
		expect(screen.getByText('depth · image/png · 2026-11-19 14:02:11')).toBeInTheDocument()
		expect(screen.getAllByRole('button', { name: 'Screenshot' })).toHaveLength(2)
	})

	it('reads - for the epoch capture time the SDK puts in for a missing one', async () => {
		stageImages({ ...twoSourceResponse(), metadata: { capturedAt: timestampOf(new Date(0)) } })
		render(Host, { props: { widget: Subject } })

		await getImages()

		expect(await screen.findByText('color · image/jpeg · -')).toBeInTheDocument()
		expect(screen.getByText('depth · image/png · -')).toBeInTheDocument()
	})

	it("keeps the drawn frames' preview URLs readable", async () => {
		stageImages(twoSourceResponse())
		render(Host, { props: { widget: Subject } })

		await getImages()
		const [first] = await screen.findAllByRole('img')

		const response = await fetch(first?.getAttribute('src') ?? '')
		expect(response.ok).toBe(true)
	})

	it("revokes the drawn frames' preview URLs on the next fetch", async () => {
		stageImages(twoSourceResponse())
		const revoke = vi.spyOn(URL, 'revokeObjectURL')
		render(Host, { props: { widget: Subject } })
		await getImages()
		const images = await screen.findAllByRole('img')
		const drawn = images.map((image) => image.getAttribute('src'))

		await getImages()

		await vi.waitFor(() => expect(revoke.mock.calls.flat()).toEqual(drawn))
	})

	it("holds a loaded image's own width and height as the frame ratio", async () => {
		stageImages(singleResponse('color', 'image/png', await encodePng(4, 2)))
		render(Host, { props: { widget: Subject } })
		await getImages()
		const frame = await screen.findByRole('group', { name: 'GetImages color' })
		expect(frameBox(frame).style.aspectRatio, 'before the image loads').toBe('16 / 9')

		await expect.poll(() => frameBox(frame).style.aspectRatio).toBe('4 / 2')
	})

	it('draws a Viam depth frame as a PNG preview', async () => {
		stageImages(singleResponse('depth', VIAM_DEPTH_MIME_TYPE, encodeDepthFrame(2, 1, [100, 200])))
		render(Host, { props: { widget: Subject } })

		await getImages()

		const preview = await screen.findByRole('img', { name: 'depth image' })
		const response = await fetch(preview.getAttribute('src') ?? '')
		const blob = await response.blob()
		expect(blob.type).toBe('image/png')
	})

	it('says a Viam depth frame it cannot decode cannot be previewed', async () => {
		stageImages(singleResponse('depth', VIAM_DEPTH_MIME_TYPE, COLOR_BYTES))
		render(Host, { props: { widget: Subject } })

		await getImages()

		expect(await screen.findByText('This image cannot be previewed')).toBeInTheDocument()
		expect(screen.queryByRole('img')).not.toBeInTheDocument()
	})

	it("saves a frame's own bytes and mime type on Screenshot", async () => {
		const downloads: string[] = []
		const blobs: Blob[] = []
		const createObjectUrl = URL.createObjectURL.bind(URL)
		vi.spyOn(URL, 'createObjectURL').mockImplementation((object) => {
			if (object instanceof Blob) blobs.push(object)
			return createObjectUrl(object)
		})
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
			this: HTMLAnchorElement
		) {
			downloads.push(this.download)
		})
		stageImages(twoSourceResponse())
		render(Host, { props: { widget: Subject } })
		await getImages()
		const depthFrame = within(await screen.findByRole('group', { name: 'GetImages depth' }))

		await userEvent.click(depthFrame.getByRole('button', { name: 'Screenshot' }))

		await vi.waitFor(() => expect(downloads).toHaveLength(1))
		expect(downloads[0]).toMatch(/^GetImages depth-.*\.png$/)
		const saved = blobs.at(-1)
		expect(saved?.type).toBe('image/png')
		expect([...new Uint8Array((await saved?.arrayBuffer()) ?? new ArrayBuffer(0))]).toEqual([
			...DEPTH_BYTES,
		])
	})

	it('adds a depth frame to the dataset with its own mime type', async () => {
		const user = userEvent.setup()
		const onAddImage = vi.fn<(imageData: ImageData) => void>()
		stageImages(twoSourceResponse())
		render(Host, { props: { widget: Subject, onAddImage } })
		await getImages()

		const depthFrame = within(await screen.findByRole('group', { name: 'GetImages depth' }))
		await user.click(depthFrame.getByRole('button', { name: 'Add to dataset' }))
		const dialog = await screen.findByRole('dialog', { name: 'Add to dataset' })
		await vi.waitFor(() => expect(within(dialog).getByText(/image\/png/)).toBeInTheDocument())
		await user.click(within(dialog).getByRole('button', { name: 'Add' }))

		expect(onAddImage).toHaveBeenCalledOnce()
		expect(onAddImage).toHaveBeenCalledWith(
			expect.objectContaining({
				mimeType: 'image/png',
				methodName: 'getImages',
				binaryData: DEPTH_BYTES,
			})
		)
	})

	it('hides Add to dataset when the app provides no dataset context', async () => {
		stageImages(twoSourceResponse())
		render(Host, { props: { widget: Subject } })

		await getImages()

		await screen.findByRole('group', { name: 'GetImages color' })
		expect(screen.queryByRole('button', { name: 'Add to dataset' })).not.toBeInTheDocument()
	})

	it('writes Get images failed to the status line when the fetch returns an error', async () => {
		stageQuery(CameraClient, 'getImages', { error: new Error('no images') })
		render(Host, { props: { widget: Subject } })

		await getImages()

		expect(await screen.findByText('Get images failed')).toBeInTheDocument()
		expect(screen.getByText('No images yet. Press Get images to fetch them.')).toBeInTheDocument()
	})

	it('says Getting images. while a fetch is in flight', async () => {
		await renderWithFetchInFlight()

		expect(screen.getByText('Getting images.')).toBeInTheDocument()
	})

	it('drops a second press of Get images while a fetch is in flight', async () => {
		await renderWithFetchInFlight()

		await getImages()

		expect(queryRequest('getImages').fetches).toBe(2)
	})

	it('holds Get images back with its reason while a fetch is in flight', async () => {
		await renderWithFetchInFlight()

		const button = screen.getByRole('button', { name: 'Get images' })
		expect(button).toBeDisabled()
		expect(button).not.toHaveAttribute('disabled')
		expect(button).not.toHaveAttribute('aria-busy')
		expect(button).toHaveAccessibleDescription(BUSY_REASON)
	})

	it('releases Get images once the fetch settles', async () => {
		holdRefetches('getImages')
		render(Host, { props: { widget: Subject } })
		await getImages()
		stageImages(twoSourceResponse())

		await refetchCall('getImages').resolve()

		await screen.findByRole('group', { name: 'GetImages color' })
		expect(screen.getByRole('button', { name: 'Get images' })).not.toBeDisabled()
	})

	it('replaces the earlier frames with the frames of a later fetch', async () => {
		stageImages(twoSourceResponse())
		render(Host, { props: { widget: Subject } })
		await getImages()
		await screen.findByRole('group', { name: 'GetImages color' })
		stageImages(singleResponse('thermal', 'image/jpeg', COLOR_BYTES))

		await getImages()

		await screen.findByRole('group', { name: 'GetImages thermal' })
		expect(screen.queryByRole('group', { name: 'GetImages color' })).not.toBeInTheDocument()
	})

	it('tells the user an empty Sources field gets every source', () => {
		render(Host, { props: { widget: Subject } })

		expect(screen.getByRole('textbox', { name: 'Sources' })).toHaveAccessibleDescription(
			'Source names, separated by commas. Leave empty to get every source.'
		)
	})

	it('asks for every source while the Sources field is empty', async () => {
		stageImages(twoSourceResponse())
		render(Host, { props: { widget: Subject } })
		expect(screen.getByRole('textbox', { name: 'Sources' })).toHaveValue('')

		await getImages()

		expect(queryRequest('getImages').args).toEqual([])
	})

	it('splits typed source names on commas, trims them, and drops empty ones', async () => {
		const user = userEvent.setup()
		stageImages(twoSourceResponse())
		render(Host, { props: { widget: Subject } })

		await user.type(screen.getByRole('textbox', { name: 'Sources' }), ' depth , thermal,, ')
		await getImages()

		expect(queryRequest('getImages').args).toEqual([['depth', 'thermal']])
	})

	it('asks for every source again once the field is cleared', async () => {
		const user = userEvent.setup()
		stageImages(twoSourceResponse())
		render(Host, { props: { widget: Subject } })
		const sources = screen.getByRole('textbox', { name: 'Sources' })
		await user.type(sources, 'depth')
		await getImages()
		expect(queryRequest('getImages').args, 'after the first fetch').toEqual([['depth']])

		await user.clear(sources)
		await getImages()

		expect(queryRequest('getImages').args).toEqual([])
	})
})

describe('Camera GetImages widget in a 320 px pane', () => {
	it('fits two returned frames within the pane', async () => {
		stageImages(twoSourceResponse())
		render(Host, { props: { widget: Subject } })
		await getImages()

		const frame = await screen.findByRole('group', { name: 'GetImages color' })
		await document.fonts.ready
		const pane = screen.getByTestId('pane')

		expect(pane.scrollWidth, 'pane content').toBeLessThanOrEqual(pane.clientWidth)
		expect(frame.getBoundingClientRect().width, 'frame').toBeLessThanOrEqual(pane.clientWidth)
	})
})
