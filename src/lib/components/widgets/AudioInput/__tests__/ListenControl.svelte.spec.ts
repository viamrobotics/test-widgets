import type { AudioChunk } from '@viamrobotics/sdk'

import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { AudioInClient, commonApi } from '@viamrobotics/sdk'
import {
	stageQuery,
	stubClient,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../ListenControl.svelte'

type FakeChunk = Pick<AudioChunk, 'audioData' | 'audioInfo'>

interface AudioRequest {
	codec: string
	durationSeconds: number
	signal: AbortSignal
}

class ChunkFeed {
	readonly requests: AudioRequest[] = []
	#pending: FakeChunk[] = []
	#wake: (() => void) | undefined

	push(...chunks: FakeChunk[]) {
		this.#pending.push(...chunks)
		this.#wake?.()
	}

	async *stream(request: AudioRequest) {
		this.requests.push(request)
		while (!request.signal.aborted) {
			const next = this.#pending.shift()
			if (next) {
				yield { startTimeNs: 0n, endTimeNs: 0n, sequence: 0, requestID: '', ...next }
				continue
			}
			await new Promise<void>((resolve) => {
				this.#wake = resolve
				request.signal.addEventListener('abort', () => resolve(), { once: true })
			})
		}
	}
}

interface ScheduledBuffer {
	startTime: number
	channels: number[][]
}

class FakeAudioContext {
	static readonly instances: FakeAudioContext[] = []
	readonly currentTime = 0
	readonly destination = {}
	readonly scheduled: ScheduledBuffer[] = []
	isClosed = false

	constructor() {
		FakeAudioContext.instances.push(this)
	}

	createBuffer(numberOfChannels: number, length: number, sampleRate: number) {
		return new AudioBuffer({ numberOfChannels, length, sampleRate })
	}

	createBufferSource() {
		let buffer: AudioBuffer | null = null
		return {
			set buffer(next: AudioBuffer | null) {
				buffer = next
			},
			connect: () => undefined,
			start: (startTime: number) => {
				const played = buffer
				if (played === null) throw new Error('A source started with no buffer')
				this.scheduled.push({
					startTime,
					channels: Array.from({ length: played.numberOfChannels }, (_, channel) => [
						...played.getChannelData(channel),
					]),
				})
			},
		}
	}

	close() {
		this.isClosed = true
		return Promise.resolve()
	}
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const PROPS = { partID: 'test-part', resourceName: 'test-audio-in' }
const SAMPLE_RATE_HZ = 8000

const pcm16Chunk = (bytes: number[] | Uint8Array, numChannels: number): FakeChunk => ({
	audioData: new Uint8Array(bytes),
	audioInfo: new commonApi.AudioInfo({
		codec: 'pcm16',
		sampleRateHz: SAMPLE_RATE_HZ,
		numChannels,
	}),
})

const halfSecondOfMonoSilence = () => pcm16Chunk(new Uint8Array(SAMPLE_RATE_HZ), 1)

const STEREO_FRAMES = [0x00, 0x40, 0x00, 0xe0, 0x00, 0xa0, 0x00, 0x10]

const stageProperties = (supportedCodecs: string[], numChannels = 2) => {
	stageQuery(AudioInClient, 'getProperties', {
		data: { supportedCodecs, sampleRateHz: SAMPLE_RATE_HZ, numChannels },
	})
}

let feed: ChunkFeed
let user: ReturnType<typeof userEvent.setup>

beforeEach(() => {
	feed = new ChunkFeed()
	stubClient(AudioInClient, {
		getAudio: (codec, durationSeconds, _previousTimestamp, _extra, options) => {
			const signal = options?.signal
			if (signal === undefined) throw new Error('GetAudio was called with no abort signal')
			return feed.stream({ codec, durationSeconds, signal })
		},
	})
	stageProperties(['pcm16'])
	FakeAudioContext.instances.length = 0
	vi.stubGlobal('AudioContext', FakeAudioContext)
	user = userEvent.setup()
})

const renderSubject = () => render(Subject, { props: PROPS })

const listenButton = () => screen.getByRole('button', { name: 'Listen' })
const recordButton = () => screen.getByRole('button', { name: 'Record' })
const downloadButton = () => screen.getByRole('button', { name: 'Download' })

const expectHeldBack = (button: HTMLElement, reason: string) => {
	expect(button).toBeDisabled()
	expect(button).not.toHaveAttribute('disabled')
	expect(button).not.toHaveAttribute('aria-busy')
	expect(button).toHaveAccessibleDescription(reason)
}

const RECORD_REASON = 'Press Listen and wait for audio first.'
const DOWNLOAD_REASON = 'Record some audio first.'

const startListening = async () => {
	const rendered = renderSubject()
	await user.click(listenButton())
	await vi.waitFor(() => expect(feed.requests).toHaveLength(1))
	return rendered
}

const scheduledCount = () => FakeAudioContext.instances[0]?.scheduled.length

const hearSilence = async () => {
	await startListening()
	feed.push(halfSecondOfMonoSilence())
	await vi.waitFor(() => expect(scheduledCount()).toBe(1))
}

const recordTwoHalfSeconds = async () => {
	await hearSilence()
	await user.click(recordButton())
	feed.push(halfSecondOfMonoSilence(), halfSecondOfMonoSilence())
	await vi.waitFor(() => expect(scheduledCount()).toBe(3))
}

const recordChunk = async (bytes: number[]) => {
	const heardBefore = scheduledCount() ?? 0
	await user.click(recordButton())
	feed.push(pcm16Chunk(bytes, 1))
	await vi.waitFor(() => expect(scheduledCount()).toBe(heardBefore + 1))
	await user.click(recordButton())
}

const captureDownloads = () => {
	const downloads: { name: string; href: string }[] = []
	vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
		this: HTMLAnchorElement
	) {
		downloads.push({ name: this.download, href: this.href })
	})
	return downloads
}

const bytesAt = async (href: string | undefined) => {
	const response = await fetch(href ?? '')
	const blob = await response.blob()
	return [...new Uint8Array(await blob.arrayBuffer())]
}

describe('AudioInput.Listen', () => {
	it('creates no AudioContext and requests no audio before Listen is pressed', () => {
		renderSubject()

		expect(FakeAudioContext.instances).toHaveLength(0)
		expect(feed.requests).toHaveLength(0)
	})

	it('streams GetAudio at duration 0 with pcm16 when Listen is pressed', async () => {
		renderSubject()

		await user.click(listenButton())

		await vi.waitFor(() =>
			expect(
				feed.requests.map(({ codec, durationSeconds }) => ({ codec, durationSeconds }))
			).toEqual([{ codec: 'pcm16', durationSeconds: 0 }])
		)
	})

	it('presses Listen while the stream runs', async () => {
		await startListening()

		expect(listenButton()).toHaveAttribute('aria-pressed', 'true')
	})

	it('plays each chunk by its own audio info, scheduled where the last one ends', async () => {
		await startListening()

		feed.push(pcm16Chunk(STEREO_FRAMES, 2), pcm16Chunk(STEREO_FRAMES.slice(0, 4), 1))

		await vi.waitFor(() =>
			expect(FakeAudioContext.instances[0]?.scheduled).toEqual([
				{
					startTime: 0,
					channels: [
						[0.5, -0.75],
						[-0.25, 0.125],
					],
				},
				{ startTime: 0.00025, channels: [[0.5, -0.25]] },
			])
		)
	})

	it("shows each channel's peak in the latest chunk as its level", async () => {
		await startListening()

		feed.push(pcm16Chunk(STEREO_FRAMES, 2))

		await vi.waitFor(() =>
			expect(
				screen
					.getAllByRole('progressbar')
					.map((meter) => [meter.getAttribute('aria-label'), meter.getAttribute('aria-valuenow')])
			).toEqual([
				['Channel 1 level', '75'],
				['Channel 2 level', '25'],
			])
		)
	})

	it('resets the channel levels to 0 after Listen stops', async () => {
		await startListening()
		feed.push(pcm16Chunk(STEREO_FRAMES, 2))
		await vi.waitFor(() =>
			expect(screen.getAllByRole('progressbar')[0]).toHaveAttribute('aria-valuenow', '75')
		)

		await user.click(listenButton())

		await vi.waitFor(() =>
			expect(
				screen.getAllByRole('progressbar').map((meter) => meter.getAttribute('aria-valuenow'))
			).toEqual(['0', '0'])
		)
	})

	it("draws GetProperties' channel count at level 0 while idle", () => {
		stageProperties(['pcm16'], 3)

		renderSubject()

		const level = screen.getByRole('group', { name: 'Level' })
		expect(
			within(level)
				.getAllByRole('progressbar')
				.map((meter) => meter.getAttribute('aria-valuenow'))
		).toEqual(['0', '0', '0'])
	})

	it('locks Codec while listening', async () => {
		await startListening()

		const codec = screen.getByRole('combobox', { name: 'Codec' })

		await userEvent.click(codec)

		expect(codec).toHaveAttribute('aria-disabled', 'true')
		expect(codec).not.toHaveAttribute('disabled')
		expect(codec).toHaveAccessibleDescription(
			expect.stringContaining('Stop listening to change the codec.')
		)
		expect(codec).toHaveAttribute('aria-expanded', 'false')
		expect(screen.queryByRole('option')).not.toBeInTheDocument()
	})

	it('holds Listen back when the device lists no codec this browser can play', () => {
		stageProperties(['opus'])

		renderSubject()

		expectHeldBack(listenButton(), 'The device lists no codec this browser can play.')
	})

	it('holds Listen back when the audio input is not connected', () => {
		stubClient(AudioInClient, undefined)

		renderSubject()

		expectHeldBack(listenButton(), 'The audio input is not connected.')
	})

	it('keeps Record held back while listening until a chunk is heard', async () => {
		renderSubject()
		expectHeldBack(recordButton(), RECORD_REASON)

		await user.click(listenButton())
		await vi.waitFor(() => expect(feed.requests).toHaveLength(1))

		expectHeldBack(recordButton(), RECORD_REASON)
	})

	it('enables Record once a chunk is heard', async () => {
		await startListening()

		feed.push(halfSecondOfMonoSilence())

		await vi.waitFor(() => expect(recordButton()).toBeEnabled())
	})

	it('holds Record back again when Listen stops', async () => {
		await hearSilence()
		await vi.waitFor(() => expect(recordButton()).toBeEnabled())

		await user.click(listenButton())

		expectHeldBack(recordButton(), RECORD_REASON)
	})

	it("plays a chunk with no audio info by the last chunk's info", async () => {
		await startListening()

		feed.push(pcm16Chunk(STEREO_FRAMES.slice(0, 4), 1), {
			audioData: new Uint8Array(STEREO_FRAMES.slice(4)),
		})

		await vi.waitFor(() =>
			expect(FakeAudioContext.instances[0]?.scheduled).toEqual([
				{ startTime: 0, channels: [[0.5, -0.25]] },
				{ startTime: 0.00025, channels: [[-0.75, 0.125]] },
			])
		)
	})

	it('stops listening when the first chunk has no audio info', async () => {
		await startListening()

		feed.push({ audioData: new Uint8Array(STEREO_FRAMES) })

		await vi.waitFor(() => expect(listenButton()).toHaveAttribute('aria-pressed', 'false'))
		expect(screen.getByTestId('status-line').textContent.trim()).toBe('Listen failed')
	})

	it('stops Listen on a second press before the first chunk is heard, after one GetAudio call', async () => {
		renderSubject()

		await user.click(listenButton())
		await user.click(listenButton())

		await vi.waitFor(() => expect(feed.requests).toHaveLength(1))
		expect(listenButton()).toHaveAttribute('aria-pressed', 'false')
	})

	it('aborts the stream and closes the context on a second Listen press', async () => {
		await startListening()

		await user.click(listenButton())

		await vi.waitFor(() => expect(FakeAudioContext.instances[0]?.isClosed).toBe(true))
		expect(feed.requests[0]?.signal.aborted, 'the stream is cancelled').toBe(true)
		expect(listenButton()).toHaveAttribute('aria-pressed', 'false')
	})

	it('counts only what is heard while Record is pressed, in KB and seconds', async () => {
		await recordTwoHalfSeconds()

		const recording = screen.getByRole('group', { name: 'Recording' })
		expect(recording).toHaveTextContent('Recording Recorded 15.6 KB Elapsed 1.0 s')
	})

	it('keeps Download held back while Record is pressed', async () => {
		await recordTwoHalfSeconds()

		expectHeldBack(downloadButton(), 'Press Record again to finish the recording first.')
	})

	it('keeps Download held back before any recording exists', () => {
		renderSubject()

		expectHeldBack(downloadButton(), DOWNLOAD_REASON)
	})

	it('downloads the recorded bytes as audio-recording.pcm16 once Record is released', async () => {
		const downloads = captureDownloads()
		await hearSilence()
		await recordChunk([1, 2, 3, 4])

		await user.click(downloadButton())

		expect(downloads.map(({ name }) => name)).toEqual(['audio-recording.pcm16'])
		expect(await bytesAt(downloads[0]?.href)).toEqual([1, 2, 3, 4])
	})

	it('replaces the earlier download when Record is pressed again', async () => {
		const downloads = captureDownloads()
		await hearSilence()
		await recordChunk([1, 2, 3, 4])
		await recordChunk([5, 6])

		await user.click(downloadButton())

		expect(await bytesAt(downloads[0]?.href)).toEqual([5, 6])
	})

	it('lists playable codecs first with pcm16 first, and the rest disabled under Cannot play here', async () => {
		stageProperties(['opus', 'pcm32', 'pcm16', 'mp3'], 1)
		renderSubject()

		await user.click(screen.getByRole('combobox', { name: 'Codec' }))

		const options = await screen.findAllByRole('option')
		expect(
			options.map((option) => [option.textContent.trim(), option.getAttribute('aria-disabled')])
		).toEqual([
			['pcm16', null],
			['pcm32', null],
			['opus', 'true'],
			['mp3', 'true'],
		])
		expect(screen.getByText('Cannot play here')).toBeInTheDocument()
	})

	it('reports a chunk that does not decode in the section indicator', async () => {
		await startListening()

		feed.push(pcm16Chunk([0x00, 0x40, 0x00], 1))

		expect(
			await screen.findByRole('button', { name: 'Listen: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})

	it('stops listening when a chunk does not decode', async () => {
		await startListening()

		feed.push(pcm16Chunk([0x00, 0x40, 0x00], 1))

		await vi.waitFor(() => expect(listenButton()).toHaveAttribute('aria-pressed', 'false'))
		expect(feed.requests[0]?.signal.aborted, 'the stream is cancelled').toBe(true)
		expect(FakeAudioContext.instances[0]?.isClosed, 'the context is closed').toBe(true)
	})

	it('aborts the stream and closes the context on unmount', async () => {
		const { unmount } = await startListening()

		unmount()

		expect(feed.requests[0]?.signal.aborted, 'the stream is cancelled').toBe(true)
		expect(FakeAudioContext.instances[0]?.isClosed, 'the context is closed').toBe(true)
	})

	it('keeps the root and the pane within 320 px', async () => {
		const { pane, root } = await renderInPane(Subject)
		await user.click(listenButton())
		await vi.waitFor(() => expect(feed.requests).toHaveLength(1))
		feed.push(pcm16Chunk(STEREO_FRAMES, 2))
		await vi.waitFor(() => expect(scheduledCount()).toBe(1))
		await user.click(recordButton())
		await screen.findByRole('group', { name: 'Recording' })

		expect(root.scrollWidth, 'the widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'the pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it('puts the channel levels in a second column beside the controls in a 672 px pane', async () => {
		await renderInPane(Subject, { width: 672 })

		const controls = screen.getByRole('combobox', { name: 'Codec' }).getBoundingClientRect()
		const levels = screen.getByRole('group', { name: 'Level' }).getBoundingClientRect()

		expect(levels.left, 'levels start right of the controls column').toBeGreaterThanOrEqual(
			controls.right
		)
		expect(levels.top, 'levels start at the top of the controls').toBeLessThan(controls.bottom)
	})

	it('stacks the channel levels below the controls in a 320 px pane', async () => {
		await renderInPane(Subject)

		const controls = listenButton().getBoundingClientRect()
		const levels = screen.getByRole('group', { name: 'Level' }).getBoundingClientRect()

		expect(levels.top, 'levels start below the controls').toBeGreaterThanOrEqual(controls.bottom)
	})
})
