import { flushSync } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { createMicrophoneStreamer } from '../create-microphone-streamer.svelte.ts'
import { createOscillatorMicrophones } from './__fixtures__/create-oscillator-microphones.ts'

const DEVICE_SAMPLE_RATE_HZ = 16_000

const RealAudioContext = globalThis.AudioContext
const contexts: AudioContext[] = []
const microphones = createOscillatorMicrophones()

class RecordedAudioContext extends RealAudioContext {
	constructor(options?: AudioContextOptions) {
		super(options)
		contexts.push(this)
	}
}

let getUserMedia: Mock<MediaDevices['getUserMedia']>

beforeEach(async () => {
	await userEvent.click(document.body)
	contexts.length = 0
	vi.stubGlobal('AudioContext', RecordedAudioContext)
	getUserMedia = vi
		.spyOn(navigator.mediaDevices, 'getUserMedia')
		.mockImplementation(microphones.open)
})

afterEach(async () => {
	vi.unstubAllGlobals()
	vi.restoreAllMocks()
	await microphones.close()
})

const makeStreamer = () => {
	// The worklet's first quanta can be silence while the microphone's track fills, so a case
	// waits for the first chunk it needs: any at all (`firstChunk`), or a chunk with the tone among
	// more than one (`heard`).
	const firstChunk = Promise.withResolvers<void>()
	const heard = Promise.withResolvers<void>()
	let isHeard = false
	let chunkCount = 0
	const onChunk = vi.fn<(chunk: Uint8Array<ArrayBuffer>) => void>((chunk) => {
		firstChunk.resolve()
		chunkCount += 1
		isHeard ||= chunk.some((byte) => byte !== 0)
		if (isHeard && chunkCount > 1) heard.resolve()
	})
	let streamer: ReturnType<typeof createMicrophoneStreamer> | undefined
	const cleanup = $effect.root(() => {
		streamer = createMicrophoneStreamer(onChunk)
	})
	if (streamer === undefined) throw new Error('The streamer was not created')
	return { streamer, cleanup, onChunk, firstChunk: firstChunk.promise, heard: heard.promise }
}

describe('createMicrophoneStreamer', () => {
	it('asks for no microphone and creates no AudioContext before a press', () => {
		const { streamer, cleanup, onChunk } = makeStreamer()

		try {
			expect(getUserMedia).not.toHaveBeenCalled()
			expect(contexts).toHaveLength(0)
			expect(streamer.isHeld).toBe(false)
			expect(onChunk).not.toHaveBeenCalled()
		} finally {
			cleanup()
		}
	})

	it('hands each captured quantum to onChunk as whole little-endian int16 samples while held', async () => {
		const { streamer, cleanup, onChunk, heard } = makeStreamer()

		try {
			streamer.press(DEVICE_SAMPLE_RATE_HZ)
			flushSync()
			expect(streamer.isHeld).toBe(true)
			expect(contexts[0]?.sampleRate).toBe(DEVICE_SAMPLE_RATE_HZ)

			await heard
			expect(onChunk.mock.calls.length).toBeGreaterThan(1)
			expect(
				onChunk.mock.calls.some(([chunk]) => chunk.some((byte) => byte !== 0)),
				'the oscillator is heard'
			).toBe(true)
			for (const [chunk] of onChunk.mock.calls) {
				expect(chunk).toBeInstanceOf(Uint8Array)
				expect(chunk.byteLength).toBeGreaterThan(0)
				expect(chunk.byteLength % 2).toBe(0)
			}
		} finally {
			cleanup()
		}
	})

	it('ends the capture on release, stopping the microphone and closing the context', async () => {
		const { streamer, cleanup, onChunk, firstChunk } = makeStreamer()

		try {
			streamer.press(DEVICE_SAMPLE_RATE_HZ)
			await firstChunk
			expect(onChunk).toHaveBeenCalled()
			streamer.release()
			flushSync()

			expect(streamer.isHeld).toBe(false)
			expect(microphones.trackStates()).toEqual(['ended'])
			expect(contexts[0]?.state).toBe('closed')
		} finally {
			cleanup()
		}
	})

	it('sends no chunk after a release', async () => {
		const { streamer, cleanup, onChunk, firstChunk } = makeStreamer()

		try {
			streamer.press(DEVICE_SAMPLE_RATE_HZ)
			await firstChunk
			expect(onChunk).toHaveBeenCalled()
			streamer.release()
			const sent = onChunk.mock.calls.length
			await vi.waitFor(() => expect(contexts[0]?.state).toBe('closed'))

			expect(onChunk).toHaveBeenCalledTimes(sent)
		} finally {
			cleanup()
		}
	})

	it('reports a microphone that cannot open and sends no chunk', async () => {
		getUserMedia.mockRejectedValue(new Error('Permission denied'))
		const { streamer, cleanup, onChunk } = makeStreamer()

		try {
			streamer.press(DEVICE_SAMPLE_RATE_HZ)
			await vi.waitFor(() => expect(streamer.error?.message).toBe('Permission denied'))

			expect(streamer.isHeld).toBe(false)
			expect(onChunk).not.toHaveBeenCalled()
		} finally {
			cleanup()
		}
	})

	it('ends the capture on unmount', async () => {
		const { streamer, cleanup, onChunk, firstChunk } = makeStreamer()

		streamer.press(DEVICE_SAMPLE_RATE_HZ)
		await firstChunk
		expect(onChunk).toHaveBeenCalled()
		cleanup()

		expect(microphones.trackStates()).toEqual(['ended'])
		expect(contexts[0]?.state).toBe('closed')
	})
})
