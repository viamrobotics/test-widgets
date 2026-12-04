import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { AudioOutClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import { renderInPane } from '#lib/components/__tests__/__fixtures__/render-in-pane.js'
import {
	stageQuery,
	stubClient,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest'
import { userEvent as browserUserEvent } from 'vitest/browser'

import Subject from '../HoldToTalkControl.svelte'
import Play from '../PlayWidget.svelte'
import { chooseFile } from './__fixtures__/choose-file.ts'
import { createOscillatorMicrophones } from './__fixtures__/create-oscillator-microphones.ts'
import { listenForHeardQuanta } from './__fixtures__/listen-for-heard-quanta.ts'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

interface StreamCall {
	info: Parameters<AudioOutClient['playStream']>[0]
	received: Uint8Array[]
	isEnded: boolean
}

const PROPS = { partID: 'test-part', resourceName: 'test-audio-out' }
const DEVICE_SAMPLE_RATE_HZ = 16_000
const INT16_HALF_SCALE = 16_384
const HEARD_PEAK = 0.9
const FETCH_TRANSPORT_ERROR = '[unknown] The fetch API does not support streaming request bodies'

const RealAudioContext = globalThis.AudioContext
const contexts: AudioContext[] = []
const microphones = createOscillatorMicrophones()

class RecordedAudioContext extends RealAudioContext {
	constructor(options?: AudioContextOptions) {
		super(options)
		contexts.push(this)
	}
}

// Resolves once PlayStream has read a chunk of the microphone past half scale.
let streamHeard = Promise.withResolvers<void>()

const receiveStream = async (
	info: StreamCall['info'],
	chunks: AsyncIterable<Uint8Array>
): Promise<StreamCall> => {
	const call: StreamCall = { info, received: [], isEnded: false }
	streamCalls.push(call)
	for await (const chunk of chunks) {
		call.received.push(chunk)
		if (clipPeak(chunk) > INT16_HALF_SCALE) streamHeard.resolve()
	}
	call.isEnded = true
	return call
}

const collectStream: AudioOutClient['playStream'] = async (info, chunks) => {
	await receiveStream(info, chunks)
}

const deferred = <TValue>() => Promise.withResolvers<TValue>()

let play: Mock<AudioOutClient['play']>
let playStream: Mock<AudioOutClient['playStream']>
let streamCalls: StreamCall[]
let quanta: ReturnType<typeof listenForHeardQuanta>
let getUserMedia: Mock<MediaDevices['getUserMedia']>
let user: ReturnType<typeof userEvent.setup>

const holdStreamOpenAfterReading = () => {
	const settle = deferred<undefined>()
	playStream.mockImplementation(async (info, chunks) => {
		await receiveStream(info, chunks)
		await settle.promise
	})
	return settle
}

const gateStreamReading = () => {
	const reading = deferred<undefined>()
	playStream.mockImplementation(async (info, chunks) => {
		await reading.promise
		await receiveStream(info, chunks)
	})
	return reading
}

const useTransportWithoutClientStreams = () => {
	playStream.mockRejectedValue(new Error(FETCH_TRANSPORT_ERROR))
}

const stageProperties = (sampleRateHz: number, numChannels: number) => {
	stageQuery(AudioOutClient, 'getProperties', {
		data: { supportedCodecs: ['pcm16', 'wav'], sampleRateHz, numChannels },
	})
}

const grantUserActivation = async () => {
	await browserUserEvent.click(document.body)
}

beforeEach(async () => {
	await grantUserActivation()
	stageProperties(DEVICE_SAMPLE_RATE_HZ, 2)
	play = vi.fn<AudioOutClient['play']>().mockResolvedValue(undefined)
	streamCalls = []
	playStream = vi.fn<AudioOutClient['playStream']>(collectStream)
	stubClient(AudioOutClient, { play, playStream })
	contexts.length = 0
	streamHeard = Promise.withResolvers<void>()
	vi.stubGlobal('AudioContext', RecordedAudioContext)
	quanta = listenForHeardQuanta(HEARD_PEAK)
	getUserMedia = vi
		.spyOn(navigator.mediaDevices, 'getUserMedia')
		.mockImplementation(microphones.open)
	user = userEvent.setup()
})

afterEach(async () => {
	for (const stream of microphones.streams) {
		for (const track of stream.getTracks()) track.stop()
	}
	await microphones.close()
})

const renderSubject = () =>
	render(InWidgetsProvider, { props: { component: Subject, props: PROPS } })

const renderWithPlay = () =>
	render(InWidgetsProvider, { props: { component: [Subject, Play], props: PROPS } })

const talkButton = () => screen.getByRole('button', { name: 'Hold to talk' })
const playButton = () => screen.getByRole('button', { name: 'Play' })
const statusLine = () => {
	const [line] = screen.getAllByTestId('status-line')
	if (line === undefined) throw new Error('Hold to talk drew no status line')
	return line
}

// The worklet's first quanta can be silence while the microphone's track fills, so a hold waits
// for the newest press's worklet to post a quantum near full scale.
const waitUntilHeard = async () => {
	const context = contexts.at(-1)
	if (context === undefined) throw new Error('No AudioContext was created')
	await quanta.heardIn(context)
	expect(quanta.peakIn(context), 'what the capture of the newest press heard').toBeGreaterThan(
		HEARD_PEAK
	)
}

const pressTalk = async () => {
	await fireEvent.pointerDown(talkButton(), { button: 0 })
	await vi.waitFor(() => expect(microphones.streams).toHaveLength(1))
}

const holdUntilHeard = async () => {
	await pressTalk()
	await waitUntilHeard()
}

const streamCall = () => {
	const [call] = streamCalls
	if (call === undefined) throw new Error('PlayStream was not called')
	return call
}

const streamedBytes = (call: StreamCall) => {
	const total = call.received.reduce((sum, chunk) => sum + chunk.byteLength, 0)
	const bytes = new Uint8Array(total)
	let offset = 0
	for (const chunk of call.received) {
		bytes.set(chunk, offset)
		offset += chunk.byteLength
	}
	return bytes
}

const pressTalkAfterFallback = async () => {
	await fireEvent.pointerDown(talkButton(), { button: 0 })
	await vi.waitFor(() =>
		expect(microphones.streams, 'the stream microphone, then the recording one').toHaveLength(2)
	)
}

const holdUntilHeardAfterFallback = async () => {
	await pressTalkAfterFallback()
	await waitUntilHeard()
}

const talkOnceWithoutClientStreams = async () => {
	useTransportWithoutClientStreams()
	await holdUntilHeardAfterFallback()
	await fireEvent.pointerUp(talkButton())
	await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(1))
	microphones.forget()
}

const clipPeak = (bytes: Uint8Array) => {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
	let peak = 0
	for (let offset = 0; offset < bytes.byteLength; offset += 2) {
		peak = Math.max(peak, Math.abs(view.getInt16(offset, true)))
	}
	return peak
}

const sentClip = () => {
	const [call] = play.mock.calls
	if (call === undefined) throw new Error('Play was not called')
	const [audioData, info] = call
	return { audioData, info }
}

const waitForSending = () => vi.waitFor(() => expect(statusLine()).toHaveTextContent('Sending.'))

const expectHeldBack = (button: HTMLElement, reason: string) => {
	expect(button, 'the held-back button').toBeDisabled()
	expect(button, 'a native disabled attribute').not.toHaveAttribute('disabled')
	expect(button, 'a busy mark').not.toHaveAttribute('aria-busy')
	expect(button, 'the reason').toHaveAccessibleDescription(reason)
}

const WAV_BYTES = new Uint8Array([1, 2, 3, 4])
const wavFile = () => new File([WAV_BYTES], 'greeting.wav', { type: 'audio/wav' })

describe('AudioOutput.HoldToTalk', () => {
	it('asks for no microphone and creates no AudioContext before a press', () => {
		renderSubject()

		expect(getUserMedia).not.toHaveBeenCalled()
		expect(contexts).toHaveLength(0)
	})

	it('shows Hold to talk pressed while the pointer is down', async () => {
		renderSubject()

		await pressTalk()

		expect(talkButton()).toHaveAttribute('aria-pressed', 'true')
	})

	it('reads Talking. while Hold to talk is held', async () => {
		renderSubject()

		await pressTalk()

		expect(statusLine()).toHaveTextContent('Talking.')
	})

	it.each([
		{ reported: DEVICE_SAMPLE_RATE_HZ, expected: DEVICE_SAMPLE_RATE_HZ },
		{ reported: 0, expected: 48_000 },
	])(
		'streams through PlayStream as mono pcm16 at $expected Hz when GetProperties reports $reported',
		async ({ reported, expected }) => {
			stageProperties(reported, 0)
			renderSubject()

			await pressTalk()

			await vi.waitFor(() =>
				expect(streamCall().info).toEqual(
					expect.objectContaining({ codec: 'pcm16', sampleRateHz: expected, numChannels: 1 })
				)
			)
		}
	)

	it('keeps the stream open while Hold to talk is held', async () => {
		renderSubject()

		await holdUntilHeard()

		expect(streamCall().isEnded).toBe(false)
	})

	it('sends what is heard to PlayStream while Hold to talk is still held', async () => {
		renderSubject()

		await holdUntilHeard()

		await streamHeard.promise
		expect(
			clipPeak(streamedBytes(streamCall())),
			'the full scale oscillator reaches past half scale'
		).toBeGreaterThan(INT16_HALF_SCALE)
	})

	it('sends the audio still queued at release before the stream ends', async () => {
		const reading = gateStreamReading()
		renderSubject()
		await holdUntilHeard()
		await fireEvent.pointerUp(talkButton())

		reading.resolve(undefined)

		await vi.waitFor(() => expect(streamCall().isEnded).toBe(true))
		expect(
			clipPeak(streamedBytes(streamCall())),
			'the full scale oscillator reaches past half scale'
		).toBeGreaterThan(INT16_HALF_SCALE)
	})

	it('sends no clip through Play after a streamed hold', async () => {
		renderSubject()
		await holdUntilHeard()

		await fireEvent.pointerUp(talkButton())

		await vi.waitFor(() => expect(streamCall().isEnded).toBe(true))
		expect(play).not.toHaveBeenCalled()
	})

	it.each([
		{
			path: 'pointer up on the button',
			release: async () => fireEvent.pointerUp(talkButton()),
		},
		{
			path: 'pointer up outside the button',
			release: async () => fireEvent.pointerUp(globalThis.window),
		},
		{
			path: 'pointer cancel',
			release: async () => fireEvent.pointerCancel(talkButton()),
		},
		{
			path: 'window blur',
			release: async () => fireEvent.blur(globalThis.window),
		},
		{
			path: 'a hidden tab',
			release: async () => {
				vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
				await fireEvent(document, new Event('visibilitychange'))
			},
		},
	])('ends the stream and stops the microphone on $path', async ({ release }) => {
		renderSubject()
		await holdUntilHeard()

		await release()

		expect(talkButton()).toHaveAttribute('aria-pressed', 'false')
		expect(microphones.trackStates()).toEqual(['ended'])
		await vi.waitFor(() => expect(streamCall().isEnded).toBe(true))
	})

	it.each(['Space', 'Enter'])(
		'holds while %s is down and ends the stream on its key up',
		async (keyName) => {
			renderSubject()
			talkButton().focus()
			await user.keyboard(`[${keyName}>]`)
			await vi.waitFor(() => expect(microphones.streams).toHaveLength(1))
			expect(talkButton(), 'held while the key is down').toHaveAttribute('aria-pressed', 'true')
			await waitUntilHeard()

			await user.keyboard(`[/${keyName}]`)

			expect(talkButton(), 'released on key up').toHaveAttribute('aria-pressed', 'false')
			expect(microphones.trackStates()).toEqual(['ended'])
			await vi.waitFor(() => expect(streamCall().isEnded).toBe(true))
		}
	)

	it('ignores a pointer button other than the primary one', async () => {
		renderSubject()

		await fireEvent.pointerDown(talkButton(), { button: 2 })

		expect(getUserMedia).not.toHaveBeenCalled()
		expect(talkButton()).toHaveAttribute('aria-pressed', 'false')
	})

	it.each([' ', 'Enter'])('holds the press once for a repeated keydown of %j', async (key) => {
		renderSubject()
		await fireEvent.keyDown(talkButton(), { key })
		await vi.waitFor(() => expect(microphones.streams).toHaveLength(1))

		await fireEvent.keyDown(talkButton(), { key, repeat: true })

		expect(getUserMedia).toHaveBeenCalledTimes(1)
	})

	it.each([' ', 'Enter'])('keeps the page from acting on a keydown of %j', async (key) => {
		renderSubject()

		const isNotPrevented = await fireEvent.keyDown(talkButton(), { key })

		expect(isNotPrevented, 'the keydown default is prevented').toBe(false)
	})

	it('leaves the keydown of a key that does not talk alone', async () => {
		renderSubject()

		const isNotPrevented = await fireEvent.keyDown(talkButton(), { key: 'a' })

		expect(isNotPrevented, 'the keydown default is kept').toBe(true)
		expect(getUserMedia).not.toHaveBeenCalled()
	})

	it('ends the stream, stops the microphone, and closes the context on unmount', async () => {
		const { unmount } = renderSubject()
		await holdUntilHeard()

		unmount()

		expect(microphones.trackStates()).toEqual(['ended'])
		await vi.waitFor(() => expect(contexts.map((context) => context.state)).toEqual(['closed']))
		await vi.waitFor(() => expect(streamCall().isEnded).toBe(true))
	})

	it('holds Hold to talk back when the audio output is not connected', () => {
		stubClient(AudioOutClient, undefined)
		renderSubject()

		expectHeldBack(talkButton(), 'The audio output is not connected.')
	})

	it('reports a denied microphone in the section indicator', async () => {
		getUserMedia.mockRejectedValue(new DOMException('Permission denied', 'NotAllowedError'))
		renderSubject()

		await fireEvent.pointerDown(talkButton(), { button: 0 })

		expect(
			await screen.findByRole('button', { name: 'Hold to talk: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})

	it('writes Hold to talk failed to the status line after a denied microphone', async () => {
		getUserMedia.mockRejectedValue(new DOMException('Permission denied', 'NotAllowedError'))
		renderSubject()

		await fireEvent.pointerDown(talkButton(), { button: 0 })

		await vi.waitFor(() => expect(statusLine()).toHaveTextContent('Hold to talk failed'))
	})

	it('keeps Hold to talk enabled and unpressed after a denied microphone', async () => {
		getUserMedia.mockRejectedValue(new DOMException('Permission denied', 'NotAllowedError'))
		renderSubject()

		await fireEvent.pointerDown(talkButton(), { button: 0 })

		await vi.waitFor(() => expect(talkButton()).toHaveAttribute('aria-pressed', 'false'))
		expect(talkButton()).not.toBeDisabled()
	})

	it('reports a PlayStream failure that is not the transport error in the section indicator', async () => {
		playStream.mockRejectedValue(new Error('speaker unplugged'))
		renderSubject()

		await fireEvent.pointerDown(talkButton(), { button: 0 })

		const indicator = await screen.findByRole('button', {
			name: 'Hold to talk: 1 error, copy to clipboard',
		})
		await fireEvent.focusIn(indicator)
		expect(screen.getByText(/speaker unplugged/iu)).toBeInTheDocument()
	})

	it('reads Sending. after release until PlayStream settles', async () => {
		const settle = holdStreamOpenAfterReading()
		renderSubject()
		await holdUntilHeard()

		await fireEvent.pointerUp(talkButton())

		await waitForSending()
		expect(talkButton()).toHaveAttribute('aria-pressed', 'false')

		settle.resolve(undefined)

		await vi.waitFor(() => expect(statusLine().textContent.trim()).toBe(''))
	})

	it('keeps Hold to talk enabled while its own PlayStream holds the playback group', async () => {
		holdStreamOpenAfterReading()
		renderSubject()
		await holdUntilHeard()

		await fireEvent.pointerUp(talkButton())

		await waitForSending()
		expect(talkButton()).not.toBeDisabled()
	})

	it('holds Play back while Hold to talk’s PlayStream is in flight', async () => {
		holdStreamOpenAfterReading()
		renderWithPlay()
		await chooseFile(wavFile())
		await holdUntilHeard()

		await fireEvent.pointerUp(talkButton())

		await waitForSending()
		expect(playButton()).toBeDisabled()
	})

	it('enables Play once the streamed hold settles', async () => {
		renderWithPlay()
		await chooseFile(wavFile())
		await holdUntilHeard()

		await fireEvent.pointerUp(talkButton())

		await vi.waitFor(() => expect(streamCall().isEnded).toBe(true))
		await vi.waitFor(() => expect(playButton()).not.toBeDisabled())
	})

	it('ignores a press of Hold to talk while the last PlayStream has not settled', async () => {
		holdStreamOpenAfterReading()
		renderSubject()
		await holdUntilHeard()
		await fireEvent.pointerUp(talkButton())
		await waitForSending()

		await fireEvent.pointerDown(talkButton(), { button: 0 })

		expect(playStream).toHaveBeenCalledTimes(1)
		expect(getUserMedia).toHaveBeenCalledTimes(1)
		expect(talkButton()).toHaveAttribute('aria-pressed', 'false')
	})

	describe('on a transport that cannot carry PlayStream', () => {
		it('keeps recording while held after PlayStream fails on the first press', async () => {
			useTransportWithoutClientStreams()
			renderSubject()

			await pressTalkAfterFallback()
			// The failed stream stops its microphone once that microphone is handed back.
			await microphones.opened()

			expect(talkButton()).toHaveAttribute('aria-pressed', 'true')
			expect(microphones.trackStates()).toEqual(['ended', 'live'])
		})

		it("sends what was heard on release as one mono pcm16 clip at GetProperties' sample rate", async () => {
			useTransportWithoutClientStreams()
			renderSubject()
			await holdUntilHeardAfterFallback()

			await fireEvent.pointerUp(talkButton())

			await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(1))
			const { audioData, info } = sentClip()
			expect(info).toEqual(
				expect.objectContaining({
					codec: 'pcm16',
					sampleRateHz: DEVICE_SAMPLE_RATE_HZ,
					numChannels: 1,
				})
			)
			expect(audioData.byteLength % 2, 'whole int16 samples').toBe(0)
			expect(
				clipPeak(audioData),
				'the full scale oscillator reaches past half scale'
			).toBeGreaterThan(INT16_HALF_SCALE)
		})

		it('records later presses without trying PlayStream again', async () => {
			renderSubject()
			await talkOnceWithoutClientStreams()

			await holdUntilHeard()
			await fireEvent.pointerUp(talkButton())

			await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(2))
			expect(playStream, 'PlayStream is tried once').toHaveBeenCalledTimes(1)
		})

		it("keeps the transport's error out of the section indicator", async () => {
			renderSubject()

			await talkOnceWithoutClientStreams()

			expect(screen.getByRole('button', { name: 'Hold to talk: No errors' })).toBeInTheDocument()
		})

		it('ends recording and stops the microphone on release', async () => {
			renderSubject()
			await talkOnceWithoutClientStreams()
			await holdUntilHeard()

			await fireEvent.pointerUp(globalThis.window)

			expect(talkButton()).toHaveAttribute('aria-pressed', 'false')
			expect(microphones.trackStates()).toEqual(['ended'])
		})

		it('sends nothing for a release before any audio was heard', async () => {
			renderSubject()
			await talkOnceWithoutClientStreams()
			const microphone = deferred<MediaStream>()
			getUserMedia.mockImplementation(() => microphone.promise)
			await fireEvent.pointerDown(talkButton(), { button: 0 })

			await fireEvent.pointerUp(talkButton())
			microphone.resolve(await microphones.open())

			await vi.waitFor(() =>
				expect(microphones.trackStates(), 'the late microphone is stopped').toEqual(['ended'])
			)
			expect(play, 'only the first press sent a clip').toHaveBeenCalledTimes(1)
		})

		it('holds Play back while its clip is sending', async () => {
			renderWithPlay()
			await talkOnceWithoutClientStreams()
			play.mockReturnValue(new Promise(() => undefined))
			await chooseFile(wavFile())
			await holdUntilHeard()

			await fireEvent.pointerUp(talkButton())

			await waitForSending()
			expect(playButton()).toBeDisabled()
		})

		it('reads Sending. while its clip is sending', async () => {
			renderSubject()
			await talkOnceWithoutClientStreams()
			play.mockReturnValue(new Promise(() => undefined))
			await holdUntilHeard()

			await fireEvent.pointerUp(talkButton())

			await waitForSending()
		})

		it('ignores a press of Hold to talk while its clip is sending', async () => {
			renderSubject()
			await talkOnceWithoutClientStreams()
			play.mockReturnValue(new Promise(() => undefined))
			await holdUntilHeard()
			await fireEvent.pointerUp(talkButton())
			await waitForSending()

			await fireEvent.pointerDown(talkButton(), { button: 0 })

			expect(microphones.streams, 'no microphone after the sending press').toHaveLength(1)
			expect(talkButton()).toHaveAttribute('aria-pressed', 'false')
		})

		it('writes Hold to talk failed to the status line when its clip rejects', async () => {
			play.mockRejectedValue(new Error('speaker unplugged'))
			renderSubject()
			useTransportWithoutClientStreams()
			await holdUntilHeardAfterFallback()

			await fireEvent.pointerUp(talkButton())

			await vi.waitFor(() => expect(statusLine()).toHaveTextContent('Hold to talk failed'))
		})
	})

	it('holds Play back while Hold to talk is held', async () => {
		renderWithPlay()
		await chooseFile(wavFile())

		await pressTalk()

		expect(playButton()).toBeDisabled()
	})

	it('holds Hold to talk back while Play is in flight', async () => {
		play.mockReturnValue(new Promise(() => undefined))
		renderWithPlay()
		await chooseFile(wavFile())

		await user.click(playButton())

		await vi.waitFor(() => expectHeldBack(talkButton(), 'Wait for the audio in flight to finish.'))
	})

	it('keeps the root within the pane while Hold to talk is held', async () => {
		const { root } = await renderInPane(Subject)
		await pressTalk()

		await vi.waitFor(() => expect(statusLine()).toHaveTextContent('Talking.'))
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
	})
})
