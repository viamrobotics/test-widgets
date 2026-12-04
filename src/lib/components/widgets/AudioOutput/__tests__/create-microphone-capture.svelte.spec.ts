import { flushSync } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { createMicrophoneCapture } from '../create-microphone-capture.svelte.ts'
import { createOscillatorMicrophones } from './__fixtures__/create-oscillator-microphones.ts'

type Handlers = Parameters<typeof createMicrophoneCapture>[0]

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

const deferred = <TValue>() => {
	let resolve: (value: TValue) => void = () => undefined
	const promise = new Promise<TValue>((settle) => {
		resolve = settle
	})
	return { promise, resolve }
}

const makeCapture = () => {
	// The worklet's first quanta can be silence while the microphone's track fills, so a case
	// waits for the first quantum it needs: any at all (`sampled`), or one with the tone (`heard`).
	const sampled = deferred<void>()
	const heard = deferred<void>()
	const onSamples = vi.fn<Handlers['onSamples']>((_session, samples) => {
		sampled.resolve()
		if (samples.some((sample) => sample !== 0)) heard.resolve()
	})
	const onReleased = vi.fn<Handlers['onReleased']>()
	let capture: ReturnType<typeof createMicrophoneCapture> | undefined
	const cleanup = $effect.root(() => {
		capture = createMicrophoneCapture({ onSamples, onReleased })
	})
	if (capture === undefined) throw new Error('The capture was not created')
	return { capture, cleanup, onSamples, onReleased, sampled: sampled.promise, heard: heard.promise }
}

describe('createMicrophoneCapture', () => {
	it('asks for no microphone and creates no AudioContext before a press', () => {
		const { capture, cleanup } = makeCapture()

		try {
			expect(getUserMedia).not.toHaveBeenCalled()
			expect(contexts).toHaveLength(0)
			expect(capture.isHeld).toBe(false)
			expect(capture.error).toBeNull()
		} finally {
			cleanup()
		}
	})

	it('holds on a press, with an AudioContext at the given sample rate and the audio microphone', async () => {
		const { capture, cleanup } = makeCapture()

		try {
			capture.press(DEVICE_SAMPLE_RATE_HZ)
			flushSync()

			expect(capture.isHeld).toBe(true)
			expect(contexts).toHaveLength(1)
			expect(contexts[0]?.sampleRate).toBe(DEVICE_SAMPLE_RATE_HZ)
			await vi.waitFor(() => expect(getUserMedia).toHaveBeenCalledWith({ audio: true }))
		} finally {
			cleanup()
		}
	})

	it('hands each captured quantum of samples to onSamples with its session', async () => {
		const { capture, cleanup, onSamples, heard } = makeCapture()

		try {
			capture.press(DEVICE_SAMPLE_RATE_HZ)
			await heard
			expect(onSamples).toHaveBeenCalled()

			const [session, samples] = onSamples.mock.calls[0] ?? []
			expect(session?.context).toBe(contexts[0])
			expect(samples).toBeInstanceOf(Float32Array)
			expect(samples?.length).toBeGreaterThan(0)
			const peak = Math.max(...onSamples.mock.calls.flatMap(([, quantum]) => [...quantum]))
			expect(peak, 'the oscillator is heard').toBeGreaterThan(0)
		} finally {
			cleanup()
		}
	})

	it('ignores a press while already held', async () => {
		const { capture, cleanup } = makeCapture()

		try {
			capture.press(DEVICE_SAMPLE_RATE_HZ)
			capture.press(DEVICE_SAMPLE_RATE_HZ)
			await vi.waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1))

			expect(contexts).toHaveLength(1)
		} finally {
			cleanup()
		}
	})

	it('releases once: stops the microphone, closes the context, and calls onReleased', async () => {
		const { capture, cleanup, onSamples, onReleased, sampled } = makeCapture()

		try {
			capture.press(DEVICE_SAMPLE_RATE_HZ)
			await sampled
			expect(onSamples).toHaveBeenCalled()
			capture.release()
			flushSync()

			expect(capture.isHeld).toBe(false)
			expect(microphones.trackStates()).toEqual(['ended'])
			expect(contexts[0]?.state).toBe('closed')
			expect(onReleased).toHaveBeenCalledTimes(1)
			expect(onReleased.mock.calls[0]?.[0].context).toBe(contexts[0])

			capture.release()
			expect(onReleased).toHaveBeenCalledTimes(1)
		} finally {
			cleanup()
		}
	})

	it('does not call onReleased for a release with no press', () => {
		const { capture, cleanup, onReleased } = makeCapture()

		try {
			capture.release()

			expect(onReleased).not.toHaveBeenCalled()
		} finally {
			cleanup()
		}
	})

	it('treats a release while the microphone is still opening as the person letting go', async () => {
		const opening = deferred<MediaStream>()
		getUserMedia.mockImplementation(() => opening.promise)
		const { capture, cleanup, onSamples, onReleased } = makeCapture()

		try {
			capture.press(DEVICE_SAMPLE_RATE_HZ)
			capture.release()
			const microphone = await microphones.open()
			opening.resolve(microphone)
			await vi.waitFor(() => expect(microphones.trackStates()).toEqual(['ended']))

			expect(capture.error).toBeNull()
			expect(capture.isHeld).toBe(false)
			expect(onSamples).not.toHaveBeenCalled()
			expect(onReleased).toHaveBeenCalledTimes(1)
		} finally {
			cleanup()
		}
	})

	it('reports a microphone that cannot open, ends the hold, and never calls onReleased', async () => {
		getUserMedia.mockRejectedValue(new Error('Permission denied'))
		const { capture, cleanup, onReleased } = makeCapture()

		try {
			capture.press(DEVICE_SAMPLE_RATE_HZ)
			await vi.waitFor(() => expect(capture.error?.message).toBe('Permission denied'))

			expect(capture.isHeld).toBe(false)
			expect(contexts[0]?.state).toBe('closed')
			expect(onReleased).not.toHaveBeenCalled()
		} finally {
			cleanup()
		}
	})

	it('clears the last failure on the next press', async () => {
		getUserMedia.mockRejectedValueOnce(new Error('Permission denied'))
		const { capture, cleanup, onSamples, sampled } = makeCapture()

		try {
			capture.press(DEVICE_SAMPLE_RATE_HZ)
			await vi.waitFor(() => expect(capture.error).not.toBeNull())

			capture.press(DEVICE_SAMPLE_RATE_HZ)
			flushSync()

			expect(capture.error).toBeNull()
			expect(capture.isHeld).toBe(true)
			await sampled
			expect(onSamples).toHaveBeenCalled()
		} finally {
			cleanup()
		}
	})

	it('reports an AudioContext that cannot be created, and asks for no microphone', () => {
		vi.stubGlobal(
			'AudioContext',
			class {
				constructor() {
					throw new Error('Unsupported sample rate')
				}
			}
		)
		const { capture, cleanup } = makeCapture()

		try {
			capture.press(DEVICE_SAMPLE_RATE_HZ)
			flushSync()

			expect(capture.error?.message).toBe('Unsupported sample rate')
			expect(capture.isHeld).toBe(false)
			expect(getUserMedia).not.toHaveBeenCalled()
		} finally {
			cleanup()
		}
	})

	it('releases on unmount', async () => {
		const { capture, cleanup, onSamples, onReleased, sampled } = makeCapture()

		capture.press(DEVICE_SAMPLE_RATE_HZ)
		await sampled
		expect(onSamples).toHaveBeenCalled()
		cleanup()

		expect(microphones.trackStates()).toEqual(['ended'])
		expect(contexts[0]?.state).toBe('closed')
		expect(onReleased).toHaveBeenCalledTimes(1)
	})
})
