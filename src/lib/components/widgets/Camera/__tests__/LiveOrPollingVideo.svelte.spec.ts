import { fireEvent, render, screen } from '@testing-library/svelte'
import { RobotClient } from '@viamrobotics/sdk'
import { stubRobotClient } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest'

import type { VideoFrameInfo } from '../live-or-polling-video'

import { VIAM_DEPTH_MIME_TYPE } from '../decode-viam-depth'
import Subject from './LiveOrPollingVideo.spec.svelte'

const stream = vi.hoisted(() => {
	const state: {
		getStream: Mock<(name: string) => void>
		remove: Mock<(name: string) => void>
		failure: Error | undefined
		makeTrack: (name: string) => MediaStream | undefined
	} = {
		getStream: vi.fn<(name: string) => void>(),
		remove: vi.fn<(name: string) => void>(),
		failure: undefined,
		makeTrack: () => undefined,
	}

	return state
})

const partID = 'test-part'

const resourceName = 'test-camera'

const stoppers: (() => void)[] = []

const truncatedDepthImage = {
	sourceName: 'depth',
	mimeType: VIAM_DEPTH_MIME_TYPE,
	image: new Uint8Array([1, 2, 3]),
}

type TrackHandler = (event: Pick<RTCTrackEvent, 'streams'>) => void

function videoElement() {
	return screen.getByLabelText<HTMLVideoElement>(`${resourceName} stream`)
}

function topOffsetFromVideo(element: HTMLElement) {
	return element.getBoundingClientRect().top - videoElement().getBoundingClientRect().top
}

function widthDifferenceFromVideo(element: HTMLElement) {
	return element.getBoundingClientRect().width - videoElement().getBoundingClientRect().width
}

function heightDifferenceFromVideo(element: HTMLElement) {
	return element.getBoundingClientRect().height - videoElement().getBoundingClientRect().height
}

function tooltipText() {
	return screen.queryByRole('tooltip')?.textContent?.replaceAll(/\s+/gu, ' ').trim()
}

function streamNamed(name: string) {
	const mediaStream = new MediaStream()
	Object.defineProperty(mediaStream, 'id', { value: name })
	return mediaStream
}

function framesNamed(name: string, width: number, height: number) {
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

	function begin() {
		paint()
		const timer = setInterval(paint, 16)
		stoppers.push(() => {
			clearInterval(timer)
			for (const track of mediaStream.getTracks()) track.stop()
		})
	}

	Object.defineProperty(mediaStream, 'id', { value: name })
	return { mediaStream, begin }
}

function playingStreamNamed(name: string, width: number, height: number) {
	const { mediaStream, begin } = framesNamed(name, width, height)
	begin()
	return mediaStream
}

async function pngOfSize(width: number, height: number) {
	const canvas = new OffscreenCanvas(width, height)
	canvas.getContext('2d')?.fillRect(0, 0, width, height)
	const blob = await canvas.convertToBlob({ type: 'image/png' })
	return new Uint8Array(await blob.arrayBuffer())
}

async function pngImage(width: number, height: number) {
	return {
		sourceName: 'color',
		mimeType: 'image/png',
		image: await pngOfSize(width, height),
	}
}

vi.mock('@viamrobotics/sdk', async (importOriginal) => ({
	...(await importOriginal<typeof import('@viamrobotics/sdk')>()),
	StreamClient: class {
		private handler: TrackHandler | undefined

		on(_event: 'track', handler: TrackHandler) {
			this.handler = handler
		}

		off() {
			this.handler = undefined
		}

		async getStream(name: string) {
			stream.getStream(name)
			if (stream.failure) throw stream.failure
			const track = stream.makeTrack(name)
			if (track) this.handler?.({ streams: [track] })
			return
		}

		async getOptions() {
			return []
		}

		async remove(name: string) {
			stream.remove(name)
			return
		}
	},
}))

vi.mock('@viamrobotics/svelte-sdk', async () => ({
	...(await import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')),
	createStreamClient: vi.fn(),
}))

beforeEach(() => {
	stubRobotClient(new RobotClient())
	stream.makeTrack = () => undefined
	stream.failure = undefined
})

afterEach(() => {
	for (const stop of stoppers.splice(0)) stop()
})

describe('LiveOrPollingVideo', () => {
	it('attaches a fresh stream after the pane is remounted', async () => {
		const tracks: MediaStream[] = []
		stream.makeTrack = (name) => {
			const track = streamNamed(name)
			tracks.push(track)
			return track
		}

		const first = render(Subject, { props: { partID, resourceName, isLive: true } })
		await vi.waitFor(() => {
			expect(videoElement().srcObject, 'the first mount shows its track').toBe(tracks[0])
		})

		first.unmount()
		await vi.waitFor(() => {
			expect(stream.remove, 'unmounting removes the stream').toHaveBeenCalledWith(resourceName)
		})

		render(Subject, { props: { partID, resourceName, isLive: true } })

		await vi.waitFor(() => {
			expect(stream.getStream, 'the remount asks for the stream again').toHaveBeenCalledTimes(2)
		})

		expect(stream.getStream, 'the remount asks for the camera by name').toHaveBeenLastCalledWith(
			resourceName
		)

		await vi.waitFor(() => {
			expect(videoElement().srcObject, 'the remount shows its own track').toBe(tracks[1])
		})
	})

	it('keeps the error overlay on the video when its scroll container scrolls', async () => {
		render(Subject, {
			props: { partID, resourceName, error: new Error('no node found') },
		})

		const errorText = await screen.findByText('Error: no node found')
		const offsetBeforeScroll = topOffsetFromVideo(errorText)
		const scroller = screen.getByTestId('scroller')

		scroller.scrollTop = 120

		expect(scroller.scrollTop, 'the container scrolled').toBe(120)
		expect(topOffsetFromVideo(errorText)).toBe(offsetBeforeScroll)
	})

	it('sizes the error overlay to the video it covers', async () => {
		render(Subject, {
			props: {
				partID,
				resourceName,
				error: new Error('no node found'),
				boxClass: 'size-100',
				fit: 'keep-ratio',
			},
		})

		const errorText = await screen.findByText('Error: no node found')
		const overlay = errorText.closest<HTMLElement>('.absolute')
		if (!overlay) throw new Error('No overlay around the error text')

		await expect
			.poll(() => widthDifferenceFromVideo(overlay), {
				message: 'the overlay is as wide as the video',
			})
			.toBe(0)

		await expect
			.poll(() => heightDifferenceFromVideo(overlay), {
				message: 'the overlay is as tall as the video',
			})
			.toBe(0)
	})

	it('draws a Loading bar along the top edge of the video while a poll loads', async () => {
		render(Subject, { props: { partID, resourceName, isLoading: true } })
		const bar = screen.getByRole('progressbar', { name: 'Loading' })

		await expect
			.poll(() => topOffsetFromVideo(bar), { message: 'the bar starts at the top edge' })
			.toBe(0)

		await expect
			.poll(() => widthDifferenceFromVideo(bar), { message: 'the bar spans the video' })
			.toBe(0)

		expect(bar.getBoundingClientRect().height).toBeLessThan(
			videoElement().getBoundingClientRect().height
		)
	})

	it('draws no progress bar once the poll has loaded', () => {
		render(Subject, { props: { partID, resourceName, isLoading: false } })

		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
	})

	it('draws a Loading bar while a Live stream waits for its first frame', async () => {
		render(Subject, { props: { partID, resourceName, isLive: true } })

		expect(await screen.findByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
	})

	it('clears the Loading bar when the first Live frame is presented', async () => {
		let beginFrames = () => {}
		stream.makeTrack = (name) => {
			const frames = framesNamed(name, 64, 48)
			beginFrames = frames.begin
			return frames.mediaStream
		}

		render(Subject, { props: { partID, resourceName, isLive: true } })
		expect(
			await screen.findByRole('progressbar', { name: 'Loading' }),
			'the bar shows while no frame has arrived'
		).toBeInTheDocument()

		beginFrames()

		await expect
			.poll(() => screen.queryByRole('progressbar'), {
				message: 'the bar leaves once the video presents a frame',
			})
			.not.toBeInTheDocument()
	})

	it('sends a failed poll to onpollingerror instead of drawing it over the video', async () => {
		const onpollingerror = vi.fn<(error: Error | undefined) => void>()
		const error = new Error('deadline exceeded')

		render(Subject, { props: { partID, resourceName, error, onpollingerror } })

		await vi.waitFor(() => {
			expect(onpollingerror).toHaveBeenLastCalledWith(error)
		})

		expect(screen.queryByText('Error: deadline exceeded')).not.toBeInTheDocument()
	})

	it('keeps the stream on the video after a reported poll fails, so the last good frame stays', async () => {
		const images = [await pngImage(200, 100)]
		const onpollingerror = vi.fn<(error: Error | undefined) => void>()
		const error = new Error('deadline exceeded')
		render(Subject, { props: { partID, resourceName, images, onpollingerror, failsLater: error } })
		await expect
			.poll(() => videoElement().videoWidth, { message: 'the good frame is drawn' })
			.toBe(200)

		const streamWithGoodFrame = videoElement().srcObject

		await fireEvent.click(screen.getByRole('button', { name: 'Fail the poll' }))

		await vi.waitFor(() => {
			expect(onpollingerror, 'the failed poll is reported').toHaveBeenLastCalledWith(error)
		})

		expect(videoElement().srcObject, 'the same stream stays').toBe(streamWithGoodFrame)
		expect(videoElement().videoWidth, 'the good frame stays').toBe(200)
	})

	it('shows the error over the video when a polled depth frame fails to decode', async () => {
		render(Subject, { props: { partID, resourceName, images: [truncatedDepthImage] } })

		expect(
			await screen.findByText('Error: Failed to decode depth frame: truncated or corrupt buffer')
		).toBeInTheDocument()
	})

	it('sends a depth frame that fails to decode to onpollingerror', async () => {
		const onpollingerror = vi.fn<(error: Error | undefined) => void>()

		render(Subject, {
			props: { partID, resourceName, images: [truncatedDepthImage], onpollingerror },
		})

		await vi.waitFor(() => {
			expect(onpollingerror).toHaveBeenLastCalledWith(
				new Error('Failed to decode depth frame: truncated or corrupt buffer')
			)
		})
	})

	it('draws the fps badge when the host takes no frame reports', () => {
		render(Subject, { props: { partID, resourceName } })

		expect(screen.getByText(/^\d+\.\dfps$/u)).toBeInTheDocument()
	})

	it('draws no fps badge when the host takes the frame reports', () => {
		const onframe = vi.fn<(frame: VideoFrameInfo) => void>()

		render(Subject, { props: { partID, resourceName, onframe } })

		expect(screen.queryByText(/fps$/u)).not.toBeInTheDocument()
	})

	it('ignores a track whose stream belongs to another resource', async () => {
		stream.makeTrack = () => streamNamed('another-camera')

		render(Subject, { props: { partID, resourceName, isLive: true } })

		await vi.waitFor(() => {
			expect(stream.getStream, 'the stream was requested').toHaveBeenCalledWith(resourceName)
		})

		expect(videoElement().srcObject).toBeNull()
	})

	it('reports the source pixel under the cursor through a cropping object-fit', async () => {
		const images = [await pngImage(200, 100)]
		render(Subject, {
			props: {
				partID,
				resourceName,
				images,
				boxClass: 'size-100',
				fit: 'crop',
				showMousePositionTooltip: true,
			},
		})

		const video = videoElement()
		await expect
			.poll(() => video.videoWidth, { message: 'the 200 px wide frame is drawn' })
			.toBe(200)

		const box = video.getBoundingClientRect()

		await fireEvent.mouseEnter(video)
		await fireEvent.mouseMove(video, { clientX: box.left + 100, clientY: box.top + 150 })

		expect(
			tooltipText(),
			'a 200 x 100 frame covering a 400 x 400 box draws at 4x, 200 px cut off each side'
		).toBe('75x38 (37.5%x37.5%)')
	})

	it('reports the Live source pixel from the video frame size', async () => {
		stream.makeTrack = (name) => playingStreamNamed(name, 200, 100)
		render(Subject, {
			props: {
				partID,
				resourceName,
				isLive: true,
				boxClass: 'size-100',
				fit: 'crop',
				showMousePositionTooltip: true,
			},
		})

		const video = videoElement()
		await expect
			.poll(() => video.videoWidth, { message: 'the 200 px wide frame is playing' })
			.toBe(200)

		const box = video.getBoundingClientRect()

		await fireEvent.mouseEnter(video)
		await fireEvent.mouseMove(video, { clientX: box.left + 100, clientY: box.top + 150 })

		expect(
			tooltipText(),
			'a 200 x 100 frame covering a 400 x 400 box draws at 4x, 200 px cut off each side'
		).toBe('75x38 (37.5%x37.5%)')
	})

	it('reports no source pixel before a frame is drawn', async () => {
		render(Subject, {
			props: {
				partID,
				resourceName,
				boxClass: 'size-100',
				fit: 'crop',
				showMousePositionTooltip: true,
			},
		})

		const video = videoElement()
		const box = video.getBoundingClientRect()

		await fireEvent.mouseEnter(video)
		await fireEvent.mouseMove(video, { clientX: box.left + 100, clientY: box.top + 150 })

		expect(tooltipText(), 'no frame has a size yet').toBe('0x0 (0.0%x0.0%)')
	})

	it('closes the cursor tooltip when the mouse leaves the video', async () => {
		render(Subject, { props: { partID, resourceName, showMousePositionTooltip: true } })
		await fireEvent.mouseEnter(videoElement())
		expect(screen.getByRole('tooltip'), 'the tooltip opens on enter').toBeInTheDocument()

		await fireEvent.mouseLeave(videoElement())

		expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
	})

	it('opens no cursor tooltip while the host leaves it off', async () => {
		render(Subject, { props: { partID, resourceName, showMousePositionTooltip: false } })

		await fireEvent.mouseEnter(videoElement())
		await fireEvent.mouseMove(videoElement(), { clientX: 10, clientY: 10 })

		expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
	})

	it('revokes the previous frame object URL when the frame changes', async () => {
		const create = vi.spyOn(URL, 'createObjectURL')
		const revoke = vi.spyOn(URL, 'revokeObjectURL')
		const { rerender } = render(Subject, {
			props: { partID, resourceName, images: [await pngImage(200, 100)] },
		})

		await vi.waitFor(() => {
			expect(create, 'the first frame gets a URL').toHaveBeenCalledTimes(1)
		})

		const firstUrl = create.mock.results[0]?.value

		await rerender({ images: [await pngImage(100, 50)] })

		await vi.waitFor(() => {
			expect(create, 'the second frame gets a URL').toHaveBeenCalledTimes(2)
		})

		expect(revoke).toHaveBeenCalledWith(firstUrl)
	})

	it('revokes the current frame object URL on unmount', async () => {
		const create = vi.spyOn(URL, 'createObjectURL')
		const revoke = vi.spyOn(URL, 'revokeObjectURL')
		const { unmount } = render(Subject, {
			props: { partID, resourceName, images: [await pngImage(200, 100)] },
		})

		await vi.waitFor(() => {
			expect(create, 'the frame gets a URL').toHaveBeenCalledTimes(1)
		})

		const url = create.mock.results[0]?.value
		expect(revoke, 'the URL is kept while the frame shows').not.toHaveBeenCalledWith(url)

		unmount()

		expect(revoke).toHaveBeenCalledWith(url)
	})

	it('sends a dropped Live stream to onstreamerror instead of drawing it over the video', async () => {
		const onstreamerror = vi.fn<(error: Error) => void>()
		const failure = new Error('stream dropped')
		stream.failure = failure

		render(Subject, { props: { partID, resourceName, isLive: true, onstreamerror } })

		await vi.waitFor(() => {
			expect(onstreamerror).toHaveBeenLastCalledWith(failure)
		})

		expect(screen.queryByText('Error: stream dropped')).not.toBeInTheDocument()
	})

	it('draws a dropped Live stream over the video for a host that takes no stream errors', async () => {
		stream.failure = new Error('stream dropped')

		render(Subject, { props: { partID, resourceName, isLive: true } })

		expect(await screen.findByText('Error: stream dropped')).toBeInTheDocument()
	})
})
