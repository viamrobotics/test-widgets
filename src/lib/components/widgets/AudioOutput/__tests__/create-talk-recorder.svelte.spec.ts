import { flushSync } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { createTalkRecorder } from '../create-talk-recorder.ts'
import { clipPeak } from './fixtures/clip-peak.ts'
import { createOscillatorMicrophones } from './fixtures/create-oscillator-microphones.ts'
import { listenForHeardQuanta } from './fixtures/listen-for-heard-quanta.ts'

const DEVICE_SAMPLE_RATE_HZ = 16_000

const RealAudioContext = globalThis.AudioContext

const contexts: AudioContext[] = []

const microphones = createOscillatorMicrophones()

let quanta: ReturnType<typeof listenForHeardQuanta>

let getUserMedia: Mock<MediaDevices['getUserMedia']>

type Clip = Parameters<Parameters<typeof createTalkRecorder>[0]>[0]

function makeRecorder() {
	const onClip = vi.fn<(clip: Clip) => void>()
	let recorder: ReturnType<typeof createTalkRecorder> | undefined
	const cleanup = $effect.root(() => {
		recorder = createTalkRecorder(onClip)
	})

	if (recorder === undefined) throw new Error('The recorder was not created')
	return { recorder, cleanup, onClip }
}

function heardByTheCapture() {
	const context = contexts[0]
	if (context === undefined) throw new Error('No AudioContext was created')
	return quanta.heardIn(context)
}

beforeEach(async () => {
	await userEvent.click(document.body)
	contexts.length = 0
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

class RecordedAudioContext extends RealAudioContext {
	constructor(options?: AudioContextOptions) {
		super(options)
		contexts.push(this)
	}
}

describe('createTalkRecorder', () => {
	it('asks for no microphone and creates no AudioContext before a press', () => {
		const { recorder, cleanup, onClip } = makeRecorder()

		try {
			expect(getUserMedia).not.toHaveBeenCalled()
			expect(contexts).toHaveLength(0)
			expect(recorder.isHeld).toBe(false)
			expect(onClip).not.toHaveBeenCalled()
		} finally {
			cleanup()
		}
	})

	it('is held from a press until its release', async () => {
		const { recorder, cleanup } = makeRecorder()

		try {
			recorder.press(DEVICE_SAMPLE_RATE_HZ)
			flushSync()
			expect(recorder.isHeld).toBe(true)

			recorder.release()
			flushSync()
			expect(recorder.isHeld).toBe(false)
			await vi.waitFor(() => expect(getUserMedia).toHaveBeenCalled())
		} finally {
			cleanup()
		}
	})

	it('hands what was heard to onClip on release, as 16-bit mono at the context sample rate', async () => {
		const { recorder, cleanup, onClip } = makeRecorder()

		try {
			recorder.press(DEVICE_SAMPLE_RATE_HZ)
			await heardByTheCapture()
			recorder.release()
			await vi.waitFor(() => expect(onClip).toHaveBeenCalledTimes(1))

			const [clip] = onClip.mock.calls[0] ?? []
			expect(clip?.sampleRateHz).toBe(DEVICE_SAMPLE_RATE_HZ)
			expect(clip?.audioData.byteLength).toBeGreaterThan(0)
			expect(clip?.audioData.byteLength % 2, 'whole int16 samples').toBe(0)
			expect(
				clipPeak(clip?.audioData ?? new Uint8Array()),
				'the oscillator is heard'
			).toBeGreaterThan(0)
		} finally {
			cleanup()
		}
	})

	it('hands nothing to onClip when released before anything was heard', async () => {
		const { recorder, cleanup, onClip } = makeRecorder()

		try {
			recorder.press(DEVICE_SAMPLE_RATE_HZ)
			recorder.release()
			await vi.waitFor(() => expect(contexts[0]?.state).toBe('closed'))

			expect(onClip).not.toHaveBeenCalled()
		} finally {
			cleanup()
		}
	})

	it('hands nothing to onClip for a release with no press', () => {
		const { recorder, cleanup, onClip } = makeRecorder()

		try {
			recorder.release()

			expect(onClip).not.toHaveBeenCalled()
		} finally {
			cleanup()
		}
	})

	it('reports a microphone that cannot open and sends no clip', async () => {
		getUserMedia.mockRejectedValue(new Error('Permission denied'))
		const { recorder, cleanup, onClip } = makeRecorder()

		try {
			recorder.press(DEVICE_SAMPLE_RATE_HZ)
			await vi.waitFor(() => expect(recorder.error?.message).toBe('Permission denied'))
			recorder.release()

			expect(recorder.isHeld).toBe(false)
			expect(onClip).not.toHaveBeenCalled()
		} finally {
			cleanup()
		}
	})

	it('sends the clip on unmount, as a release', async () => {
		const { recorder, cleanup, onClip } = makeRecorder()

		recorder.press(DEVICE_SAMPLE_RATE_HZ)
		await heardByTheCapture()
		cleanup()

		expect(onClip).toHaveBeenCalledTimes(1)
		expect(onClip.mock.calls[0]?.[0].audioData.byteLength).toBeGreaterThan(0)
	})
})
