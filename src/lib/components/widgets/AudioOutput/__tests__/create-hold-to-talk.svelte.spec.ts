import type { AudioOutClient } from '@viamrobotics/sdk'

import { flushSync } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { createInFlightGuard } from '../../../in-flight-guard.svelte.ts'
import { createHoldToTalk } from '../create-hold-to-talk.svelte.ts'
import { createOscillatorMicrophones } from './__fixtures__/create-oscillator-microphones.ts'
import { listenForHeardQuanta } from './__fixtures__/listen-for-heard-quanta.ts'

interface StreamCall {
	info: Parameters<AudioOutClient['playStream']>[0]
	received: Uint8Array[]
	isEnded: boolean
}

const DEVICE_SAMPLE_RATE_HZ = 16_000
const FETCH_TRANSPORT_ERROR = '[unknown] The fetch API does not support streaming request bodies'

const RealAudioContext = globalThis.AudioContext
const contexts: AudioContext[] = []
const microphones = createOscillatorMicrophones()
const streamCalls: StreamCall[] = []

class RecordedAudioContext extends RealAudioContext {
	constructor(options?: AudioContextOptions) {
		super(options)
		contexts.push(this)
	}
}

// Resolves once PlayStream has read its first chunk of the microphone.
let firstReceived = Promise.withResolvers<void>()

const collectStream: AudioOutClient['playStream'] = async (info, chunks) => {
	const call: StreamCall = { info, received: [], isEnded: false }
	streamCalls.push(call)
	for await (const chunk of chunks) {
		call.received.push(chunk)
		firstReceived.resolve()
	}
	call.isEnded = true
}

let quanta: ReturnType<typeof listenForHeardQuanta>
let getUserMedia: Mock<MediaDevices['getUserMedia']>
let play: Mock<AudioOutClient['play']>
let playStream: Mock<AudioOutClient['playStream']>

beforeEach(async () => {
	await userEvent.click(document.body)
	contexts.length = 0
	firstReceived = Promise.withResolvers<void>()
	streamCalls.length = 0
	play = vi.fn<AudioOutClient['play']>().mockResolvedValue(undefined)
	playStream = vi.fn<AudioOutClient['playStream']>(collectStream)
	vi.stubGlobal('AudioContext', RecordedAudioContext)
	quanta = listenForHeardQuanta()
	getUserMedia = vi
		.spyOn(navigator.mediaDevices, 'getUserMedia')
		.mockImplementation(microphones.open)
})

afterEach(async () => {
	vi.unstubAllGlobals()
	vi.restoreAllMocks()
	await microphones.close()
})

const makeTalk = (hasClient = true) => {
	const playback = createInFlightGuard()
	let talk: ReturnType<typeof createHoldToTalk> | undefined
	const cleanup = $effect.root(() => {
		talk = createHoldToTalk({ current: hasClient ? { play, playStream } : undefined }, playback)
	})
	if (talk === undefined) throw new Error('The talk control was not created')
	return { talk, playback, cleanup }
}

/** Resolves once the newest press's capture worklet has handed it a quantum with the tone. */
const heardByTheNewestCapture = () => {
	const context = contexts.at(-1)
	if (context === undefined) throw new Error('No AudioContext was created')
	return quanta.heardIn(context)
}

const streamCall = () => {
	const [call] = streamCalls
	if (call === undefined) throw new Error('PlayStream was not called')
	return call
}

const errorMessages = (talk: ReturnType<typeof createHoldToTalk>) =>
	talk.errorSources.flatMap((source) => (source.error === null ? [] : [source.error.message]))

describe('createHoldToTalk', () => {
	it('asks for no microphone and creates no AudioContext before a press', () => {
		const { talk, cleanup } = makeTalk()

		try {
			expect(getUserMedia).not.toHaveBeenCalled()
			expect(contexts).toHaveLength(0)
			expect(talk.isHeld).toBe(false)
			expect(talk.isSending).toBe(false)
			expect(talk.ownsPlayback).toBe(false)
		} finally {
			cleanup()
		}
	})

	it('streams the microphone through PlayStream as mono pcm16 while held, holding the playback group', async () => {
		const { talk, playback, cleanup } = makeTalk()

		try {
			talk.press(DEVICE_SAMPLE_RATE_HZ)
			flushSync()

			expect(talk.isHeld).toBe(true)
			expect(talk.ownsPlayback).toBe(true)
			expect(playback.isBusy).toBe(true)
			expect(playStream).toHaveBeenCalledTimes(1)
			expect(streamCall().info).toMatchObject({
				codec: 'pcm16',
				sampleRateHz: DEVICE_SAMPLE_RATE_HZ,
				numChannels: 1,
			})
			await firstReceived.promise
			expect(streamCall().received.length).toBeGreaterThan(0)
			expect(play).not.toHaveBeenCalled()
		} finally {
			cleanup()
		}
	})

	it('ends the stream on release once its queued audio is sent, then gives the playback group back', async () => {
		const { talk, playback, cleanup } = makeTalk()

		try {
			talk.press(DEVICE_SAMPLE_RATE_HZ)
			await firstReceived.promise
			expect(streamCall().received.length).toBeGreaterThan(0)
			talk.release()
			flushSync()
			expect(talk.isHeld).toBe(false)

			await vi.waitFor(() => expect(streamCall().isEnded).toBe(true))
			await vi.waitFor(() => expect(playback.isBusy).toBe(false))

			expect(talk.isSending).toBe(false)
			expect(talk.ownsPlayback).toBe(false)
			expect(microphones.trackStates()).toEqual(['ended'])
			expect(errorMessages(talk)).toEqual([])
		} finally {
			cleanup()
		}
	})

	it('drops a press while already held', async () => {
		const { talk, cleanup } = makeTalk()

		try {
			talk.press(DEVICE_SAMPLE_RATE_HZ)
			talk.press(DEVICE_SAMPLE_RATE_HZ)
			await vi.waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1))

			expect(playStream).toHaveBeenCalledTimes(1)
		} finally {
			cleanup()
		}
	})

	it('drops a press while the playback group is busy, asking for no microphone', () => {
		const { talk, playback, cleanup } = makeTalk()

		try {
			void playback.run(() => new Promise(() => undefined))
			talk.press(DEVICE_SAMPLE_RATE_HZ)
			flushSync()

			expect(talk.isHeld).toBe(false)
			expect(talk.ownsPlayback).toBe(false)
			expect(getUserMedia).not.toHaveBeenCalled()
			expect(playStream).not.toHaveBeenCalled()
		} finally {
			cleanup()
		}
	})

	it('holds nothing and asks for no microphone when there is no client', async () => {
		const { talk, playback, cleanup } = makeTalk(false)

		try {
			talk.press(DEVICE_SAMPLE_RATE_HZ)
			await vi.waitFor(() => expect(playback.isBusy).toBe(false))

			expect(talk.isHeld).toBe(false)
			expect(talk.ownsPlayback).toBe(false)
			expect(getUserMedia).not.toHaveBeenCalled()
		} finally {
			cleanup()
		}
	})

	it('records and sends one clip through Play on release when the transport cannot stream', async () => {
		playStream.mockRejectedValue(new Error(FETCH_TRANSPORT_ERROR))
		const { talk, playback, cleanup } = makeTalk()

		try {
			talk.press(DEVICE_SAMPLE_RATE_HZ)
			await vi.waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(2))
			expect(talk.isHeld).toBe(true)
			await heardByTheNewestCapture()
			talk.release()

			await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(1))
			const [audioData, info] = play.mock.calls[0] ?? []
			expect(audioData?.byteLength).toBeGreaterThan(0)
			expect(info).toMatchObject({
				codec: 'pcm16',
				sampleRateHz: DEVICE_SAMPLE_RATE_HZ,
				numChannels: 1,
			})
			await vi.waitFor(() => expect(playback.isBusy).toBe(false))
			expect(talk.isSending).toBe(false)
			expect(errorMessages(talk), 'a transport that cannot stream is not a failure').toEqual([])
		} finally {
			cleanup()
		}
	})

	it('records every later press without trying PlayStream again once the transport cannot stream', async () => {
		playStream.mockRejectedValue(new Error(FETCH_TRANSPORT_ERROR))
		const { talk, playback, cleanup } = makeTalk()

		try {
			talk.press(DEVICE_SAMPLE_RATE_HZ)
			await vi.waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(2))
			talk.release()
			await vi.waitFor(() => expect(playback.isBusy).toBe(false))

			talk.press(DEVICE_SAMPLE_RATE_HZ)
			flushSync()

			expect(talk.isHeld).toBe(true)
			expect(playStream).toHaveBeenCalledTimes(1)
			await vi.waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(3))
		} finally {
			cleanup()
		}
	})

	it('reports a PlayStream failure that is not the transport limit', async () => {
		playStream.mockRejectedValue(new Error('speaker unplugged'))
		const { talk, cleanup } = makeTalk()

		try {
			talk.press(DEVICE_SAMPLE_RATE_HZ)
			await vi.waitFor(() => expect(errorMessages(talk)).toEqual(['speaker unplugged']))
		} finally {
			cleanup()
		}
	})

	it('reports a microphone that cannot open', async () => {
		getUserMedia.mockRejectedValue(new Error('Permission denied'))
		const { talk, cleanup } = makeTalk()

		try {
			talk.press(DEVICE_SAMPLE_RATE_HZ)
			await vi.waitFor(() => expect(errorMessages(talk)).toContain('Permission denied'))
		} finally {
			cleanup()
		}
	})

	it('ends the stream and stops the microphone at once on unmount', async () => {
		const { talk, playback, cleanup } = makeTalk()

		talk.press(DEVICE_SAMPLE_RATE_HZ)
		await firstReceived.promise
		expect(streamCall().received.length).toBeGreaterThan(0)
		cleanup()

		expect(microphones.trackStates()).toEqual(['ended'])
		await vi.waitFor(() => expect(streamCall().isEnded).toBe(true))
		await vi.waitFor(() => expect(playback.isBusy).toBe(false))
	})
})
