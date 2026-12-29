import { Code } from '@connectrpc/connect'
import { AudioInClient } from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

const ONE_SECOND_MS = 1000
const SAMPLE_RATE_HZ = 48_000
const DURATION_SECONDS = 0.25
const INT16_BYTES = 2
const FLOAT32_BYTES = 4
const INT16_SCALE = 32_768
// A tenth of full scale, with room for the int16 rounding.
const PEAK_LIMIT = 0.101
const AUDIBLE_PEAK = 0.01
const LITTLE_ENDIAN = true
const NANOSECONDS_PER_SECOND = 1_000_000_000
const PREVIOUS_TIMESTAMP_NS = 5_000n
// One second of audio, plus the stream's short lead over real time.
const MAX_SECONDS_WITH_LEAD = 1.2

describe('demo audio input', () => {
	let machine: DemoMachine | undefined

	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		machine?.dispose()
		machine = undefined
		vi.useRealTimers()
	})

	function demoAudioInput() {
		machine = createDemoMachine()
		return new AudioInClient(machine.client, demoResourceName('audio-input'))
	}

	async function capture(audioIn: AudioInClient, codec: string, previousTimestamp = 0n) {
		const collected = Array.fromAsync(audioIn.getAudio(codec, DURATION_SECONDS, previousTimestamp))
		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS)
		return collected
	}

	/** Starts an endless stream and leaves it waiting on its next chunk. */
	async function startWaitingStream(audioIn: AudioInClient, signal?: AbortSignal) {
		const stream = audioIn.getAudio('pcm16', 0, 0n, {}, { signal })
		const chunks = stream[Symbol.asyncIterator]()
		await chunks.next()
		await chunks.next()
		const pending = chunks.next()
		await vi.advanceTimersByTimeAsync(0)
		// Wrapped, so returning from this function does not await the pending chunk.
		return { next: pending }
	}

	it('sends exactly the requested duration in numbered chunks, then ends', async () => {
		const chunks = await capture(demoAudioInput(), 'pcm16')

		const byteCount = chunks.reduce((sum, chunk) => sum + chunk.audioData.byteLength, 0)
		expect(byteCount).toBe(DURATION_SECONDS * SAMPLE_RATE_HZ * INT16_BYTES)
		expect(chunks.map((chunk) => chunk.sequence)).toEqual([...chunks.keys()])
		expect(chunks.length).toBeGreaterThan(1)
		expect(vi.getTimerCount()).toBe(0)
	})

	it('paces an endless stream at real time', async () => {
		const audioIn = demoAudioInput()
		const abort = new AbortController()
		let byteCount = 0
		async function drain() {
			for await (const chunk of audioIn.getAudio('pcm16', 0, 0n, {}, { signal: abort.signal })) {
				byteCount += chunk.audioData.byteLength
			}
		}
		const drained = expect(drain()).rejects.toThrow()

		await vi.advanceTimersByTimeAsync(ONE_SECOND_MS)
		const seconds = byteCount / INT16_BYTES / SAMPLE_RATE_HZ
		abort.abort()
		await drained

		expect(seconds).toBeGreaterThanOrEqual(1)
		expect(seconds).toBeLessThanOrEqual(MAX_SECONDS_WITH_LEAD)
	})

	it('sends an audible tone that stays quiet', async () => {
		const chunks = await capture(demoAudioInput(), 'pcm16')

		const peaks = chunks.map((chunk) => {
			const view = new DataView(chunk.audioData.buffer, chunk.audioData.byteOffset)
			const samples = Array.from(
				{ length: chunk.audioData.byteLength / INT16_BYTES },
				(_, index) => Math.abs(view.getInt16(index * INT16_BYTES, LITTLE_ENDIAN)) / INT16_SCALE
			)
			return Math.max(...samples)
		})
		expect(Math.min(...peaks)).toBeGreaterThan(AUDIBLE_PEAK)
		expect(Math.max(...peaks)).toBeLessThanOrEqual(PEAK_LIMIT)
	})

	it('describes each chunk and lines the timestamps up', async () => {
		const chunks = await capture(demoAudioInput(), 'pcm16', PREVIOUS_TIMESTAMP_NS)

		expect(chunks[0]?.audioInfo).toMatchObject({
			codec: 'pcm16',
			sampleRateHz: SAMPLE_RATE_HZ,
			numChannels: 1,
		})
		expect(chunks[0]?.startTimeNs).toBe(PREVIOUS_TIMESTAMP_NS)
		expect(chunks[1]?.startTimeNs).toBe(chunks[0]?.endTimeNs)
		expect(chunks.at(-1)?.endTimeNs).toBe(
			PREVIOUS_TIMESTAMP_NS + BigInt(DURATION_SECONDS * NANOSECONDS_PER_SECOND)
		)
		expect(chunks[0]?.requestID).not.toBe('')
	})

	it('writes float samples four bytes wide', async () => {
		const chunks = await capture(demoAudioInput(), 'pcm32_float')

		const byteCount = chunks.reduce((sum, chunk) => sum + chunk.audioData.byteLength, 0)
		expect(byteCount).toBe(DURATION_SECONDS * SAMPLE_RATE_HZ * FLOAT32_BYTES)
	})

	it('reports the codecs it sends', async () => {
		await expect(demoAudioInput().getProperties()).resolves.toMatchObject({
			supportedCodecs: ['pcm16', 'pcm32_float'],
			sampleRateHz: SAMPLE_RATE_HZ,
			numChannels: 1,
		})
	})

	it('rejects a codec it does not support', async () => {
		const chunks = demoAudioInput().getAudio('mp3', DURATION_SECONDS)

		await expect(Array.fromAsync(chunks)).rejects.toMatchObject({ code: Code.InvalidArgument })
	})

	it('leaves no timer pending after the caller aborts', async () => {
		const abort = new AbortController()
		const pending = await startWaitingStream(demoAudioInput(), abort.signal)
		const rejected = expect(pending.next).rejects.toMatchObject({ code: Code.Canceled })
		expect(vi.getTimerCount()).toBe(1)

		abort.abort()

		expect(vi.getTimerCount()).toBe(0)
		await rejected
	})

	it('ends the stream and leaves no timer pending after dispose', async () => {
		const pending = await startWaitingStream(demoAudioInput())
		expect(vi.getTimerCount()).toBe(1)

		machine?.dispose()

		expect(vi.getTimerCount()).toBe(0)
		await expect(pending.next).resolves.toMatchObject({ done: true })
	})
})
