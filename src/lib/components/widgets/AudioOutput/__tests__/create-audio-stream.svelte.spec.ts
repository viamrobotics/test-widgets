import type { AudioOutClient } from '@viamrobotics/sdk'

import { flushSync } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createAudioStream } from '../create-audio-stream.svelte.ts'

const format = { codec: 'pcm16', sampleRateHz: 48_000, numChannels: 1 }

const CHUNK_BYTES = 8192

const fileBytes = new Uint8Array(20_000).fill(5)

const file: StreamSource = { kind: 'file', audioData: fileBytes }

const microphone: StreamSource = { kind: 'microphone' }

type StreamClient = Parameters<typeof createAudioStream>[0]

type PlayStream = AudioOutClient['playStream']

type StreamSource = Parameters<ReturnType<typeof createAudioStream>['start']>[1]

interface Received {
	chunks: Uint8Array[]
	isEnded: boolean
}

function makeStream(client: StreamClient) {
	let stream: ReturnType<typeof createAudioStream> | undefined
	const cleanup = $effect.root(() => {
		stream = createAudioStream(client)
	})

	if (stream === undefined) throw new Error('The stream was not created')
	return { stream, cleanup }
}

function recordingSink() {
	const received: Received[] = []
	const playStream = vi.fn<PlayStream>(async (_info, chunks) => {
		const call: Received = { chunks: [], isEnded: false }
		received.push(call)
		for await (const chunk of chunks) call.chunks.push(chunk)
		call.isEnded = true
	})

	return { playStream, received }
}

afterEach(() => {
	vi.useRealTimers()
})

describe('createAudioStream', () => {
	it('sends the format to playStream', async () => {
		const { playStream } = recordingSink()
		const { stream, cleanup } = makeStream({ current: { playStream } })

		try {
			await stream.start(format, file)

			expect(playStream.mock.calls[0]?.[0]).toMatchObject(format)
		} finally {
			cleanup()
		}
	})

	it('cuts a file into chunks of at most 8192 bytes, and closes the stream after them', async () => {
		const { playStream, received } = recordingSink()
		const { stream, cleanup } = makeStream({ current: { playStream } })

		try {
			await stream.start(format, file)

			expect(received[0]?.chunks.map((chunk) => chunk.byteLength)).toEqual([
				CHUNK_BYTES,
				CHUNK_BYTES,
				fileBytes.byteLength - 2 * CHUNK_BYTES,
			])

			expect(received[0]?.isEnded).toBe(true)
		} finally {
			cleanup()
		}
	})

	it('counts the bytes the call has read, and ends done', async () => {
		const { playStream } = recordingSink()
		const { stream, cleanup } = makeStream({ current: { playStream } })

		try {
			await stream.start(format, file)

			expect(stream.sentBytes).toBe(fileBytes.byteLength)
			expect(stream.status).toBe('done')
			expect(stream.error).toBeNull()
		} finally {
			cleanup()
		}
	})

	it('reports streaming until the call settles', async () => {
		const call = Promise.withResolvers<undefined>()
		const playStream = vi.fn<PlayStream>().mockReturnValue(call.promise)
		const { stream, cleanup } = makeStream({ current: { playStream } })

		try {
			const ended = stream.start(format, file)
			expect(stream.status, 'while the call is in flight').toBe('streaming')

			call.resolve(undefined)
			await ended

			expect(stream.status, 'once the call resolves').toBe('done')
		} finally {
			cleanup()
		}
	})

	it('ends in error with the call’s error when the call rejects', async () => {
		const playStream = vi.fn<PlayStream>().mockRejectedValue(new Error('no sink'))
		const { stream, cleanup } = makeStream({ current: { playStream } })

		try {
			await stream.start(format, file)

			expect(stream.status).toBe('error')
			expect(stream.error?.message).toBe('no sink')
		} finally {
			cleanup()
		}
	})

	it('starts nothing with no client, and returns a settled promise', async () => {
		const { stream, cleanup } = makeStream({ current: undefined })

		try {
			await stream.start(format, file)

			expect(stream.status).toBe('idle')
		} finally {
			cleanup()
		}
	})

	it('drops a start while a stream is running', async () => {
		const call = Promise.withResolvers<undefined>()
		const playStream = vi.fn<PlayStream>().mockReturnValue(call.promise)
		const { stream, cleanup } = makeStream({ current: { playStream } })

		try {
			void stream.start(format, file)
			await stream.start(format, file)

			expect(playStream).toHaveBeenCalledTimes(1)
		} finally {
			call.resolve(undefined)
			cleanup()
		}
	})

	it('ends done on stop, and drops the chunks the call has not read', async () => {
		const reading = Promise.withResolvers<undefined>()
		const received: Received[] = []
		const playStream = vi.fn<PlayStream>(async (_info, chunks) => {
			await reading.promise
			const call: Received = { chunks: [], isEnded: false }
			received.push(call)
			for await (const chunk of chunks) call.chunks.push(chunk)
			call.isEnded = true
		})

		const { stream, cleanup } = makeStream({ current: { playStream } })

		try {
			const ended = stream.start(format, file)

			stream.stop()
			reading.resolve(undefined)
			await ended
			await vi.waitFor(() => expect(received[0]?.isEnded).toBe(true))

			expect(stream.status).toBe('done')
			expect(received[0]?.chunks).toEqual([])
		} finally {
			cleanup()
		}
	})

	it('stays done when a stopped stream rejects afterwards', async () => {
		const call = Promise.withResolvers<undefined>()
		const playStream = vi.fn<PlayStream>().mockReturnValue(call.promise)
		const { stream, cleanup } = makeStream({ current: { playStream } })

		try {
			const ended = stream.start(format, file)
			stream.stop()
			await ended

			call.reject(new Error('stream aborted'))
			await new Promise<void>((resolve) => {
				setTimeout(resolve)
			})

			expect(stream.status).toBe('done')
			expect(stream.error).toBeNull()
		} finally {
			cleanup()
		}
	})

	it('stays idle when stop has no stream to end', () => {
		const { stream, cleanup } = makeStream({ current: undefined })

		try {
			stream.stop()

			expect(stream.status).toBe('idle')
		} finally {
			cleanup()
		}
	})

	it('counts the seconds a stream has run', async () => {
		vi.useFakeTimers()
		const call = Promise.withResolvers<undefined>()
		const playStream = vi.fn<PlayStream>().mockReturnValue(call.promise)
		const { stream, cleanup } = makeStream({ current: { playStream } })

		try {
			void stream.start(format, file)

			await vi.advanceTimersByTimeAsync(3000)

			expect(stream.elapsedSeconds).toBe(3)
		} finally {
			call.resolve(undefined)
			cleanup()
		}
	})

	it('ends in error with the microphone’s error when the microphone cannot open', async () => {
		vi.spyOn(navigator.mediaDevices, 'getUserMedia').mockRejectedValue(
			new DOMException('Permission denied', 'NotAllowedError')
		)

		const { playStream, received } = recordingSink()
		const { stream, cleanup } = makeStream({ current: { playStream } })

		try {
			void stream.start(format, microphone)

			await vi.waitFor(() => {
				flushSync()
				expect(stream.status).toBe('error')
			})

			expect(stream.error?.name).toBe('NotAllowedError')
			await vi.waitFor(() => expect(received[0]?.isEnded).toBe(true))
		} finally {
			cleanup()
		}
	})
})
