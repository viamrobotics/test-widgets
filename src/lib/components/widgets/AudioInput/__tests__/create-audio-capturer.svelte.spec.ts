import type { AudioChunk, AudioInClient } from '@viamrobotics/sdk'

import { commonApi } from '@viamrobotics/sdk'
import { describe, expect, it, vi } from 'vitest'

import { createAudioCapturer } from '../create-audio-capturer.svelte.ts'

const makeChunk = (audioData: Uint8Array, overrides: Partial<AudioChunk> = {}): AudioChunk => ({
	audioData,
	startTimeNs: 0n,
	endTimeNs: 0n,
	sequence: 0,
	requestID: '',
	...overrides,
})

async function* makeChunkStream(chunks: Uint8Array[]) {
	for (const [index, chunk] of chunks.entries()) {
		yield makeChunk(chunk, {
			audioInfo:
				index === 0
					? new commonApi.AudioInfo({ codec: 'wav', sampleRateHz: 48_000, numChannels: 2 })
					: new commonApi.AudioInfo({ codec: 'other', sampleRateHz: 1, numChannels: 1 }),
			endTimeNs: BigInt((index + 1) * 1000),
		})
	}
}

async function* makeErrorStream(message: string) {
	yield makeChunk(new Uint8Array([1]))
	throw new Error(message)
}

async function* makeAbortableStream(signal: AbortSignal | undefined) {
	yield makeChunk(new Uint8Array([1, 2, 3]))
	await new Promise<never>((_, reject) => {
		signal?.addEventListener('abort', () => reject(signal.reason))
	})
}

const makeCapturer = (getAudio: AudioInClient['getAudio'] | undefined) => {
	let capturer: ReturnType<typeof createAudioCapturer> | undefined
	const cleanup = $effect.root(() => {
		capturer = createAudioCapturer({
			current: getAudio === undefined ? undefined : { callOptions: {}, getAudio },
		})
	})
	if (capturer === undefined) throw new Error('The capturer was not created')
	return { capturer, cleanup }
}

const readDownload = async (url: string | undefined) => {
	if (url === undefined) throw new Error('The capture has no download')
	const response = await fetch(url)
	const blob = await response.blob()
	return { bytes: [...new Uint8Array(await blob.arrayBuffer())], type: blob.type }
}

const abortableGetAudio = () =>
	vi.fn<AudioInClient['getAudio']>((_codec, _duration, _timestamp, _extra, options) =>
		makeAbortableStream(options?.signal)
	)

describe('createAudioCapturer', () => {
	it('sets status to done with the total bytes and no error after a capture', async () => {
		const { capturer, cleanup } = makeCapturer(
			vi
				.fn<AudioInClient['getAudio']>()
				.mockReturnValue(makeChunkStream([new Uint8Array([1, 2, 3]), new Uint8Array([4, 5])]))
		)

		try {
			await capturer.start('wav', 3)

			expect(capturer.status).toBe('done')
			expect(capturer.totalBytes).toBe(5)
			expect(capturer.error).toBeNull()
		} finally {
			cleanup()
		}
	})

	it.each([
		['mp3', 'audio/mpeg'],
		['wav', 'audio/wav'],
		['aac', 'audio/aac'],
		['opus', 'audio/ogg'],
		['flac', 'audio/flac'],
		['pcm16', 'audio/octet-stream'],
	])('builds a download of the merged bytes for the %s codec typed %s', async (codec, type) => {
		const { capturer, cleanup } = makeCapturer(
			vi
				.fn<AudioInClient['getAudio']>()
				.mockReturnValue(makeChunkStream([new Uint8Array([1, 2, 3]), new Uint8Array([4, 5])]))
		)

		try {
			await capturer.start(codec, 3)

			expect(await readDownload(capturer.downloadUrl)).toEqual({ bytes: [1, 2, 3, 4, 5], type })
		} finally {
			cleanup()
		}
	})

	it('counts every chunk the stream returns', async () => {
		const { capturer, cleanup } = makeCapturer(
			vi
				.fn<AudioInClient['getAudio']>()
				.mockReturnValue(
					makeChunkStream([new Uint8Array([1]), new Uint8Array([2]), new Uint8Array([3])])
				)
		)

		try {
			await capturer.start('wav', 3)

			expect(capturer.chunkCount).toBe(3)
		} finally {
			cleanup()
		}
	})

	it("takes the audio info from the first chunk's info", async () => {
		const { capturer, cleanup } = makeCapturer(
			vi
				.fn<AudioInClient['getAudio']>()
				.mockReturnValue(makeChunkStream([new Uint8Array([1]), new Uint8Array([2])]))
		)

		try {
			await capturer.start('wav', 3)

			expect(capturer.audioInfo).toEqual({ codec: 'wav', sampleRateHz: 48_000, numChannels: 2 })
		} finally {
			cleanup()
		}
	})

	it('reads the last end timestamp from the last chunk', async () => {
		const { capturer, cleanup } = makeCapturer(
			vi
				.fn<AudioInClient['getAudio']>()
				.mockReturnValue(
					makeChunkStream([new Uint8Array([1]), new Uint8Array([2]), new Uint8Array([3])])
				)
		)

		try {
			await capturer.start('wav', 3)

			expect(capturer.lastChunk?.endTimeNs).toBe(3000n)
		} finally {
			cleanup()
		}
	})

	it('sends the previous timestamp it is given', async () => {
		const getAudio = vi
			.fn<AudioInClient['getAudio']>()
			.mockReturnValue(makeChunkStream([new Uint8Array([1])]))
		const { capturer, cleanup } = makeCapturer(getAudio)

		try {
			await capturer.start('wav', 3, 42n)

			expect(getAudio.mock.calls[0]?.[2]).toBe(42n)
		} finally {
			cleanup()
		}
	})

	it('sends a previous timestamp of 0 when none is given', async () => {
		const getAudio = vi
			.fn<AudioInClient['getAudio']>()
			.mockReturnValue(makeChunkStream([new Uint8Array([1])]))
		const { capturer, cleanup } = makeCapturer(getAudio)

		try {
			await capturer.start('wav', 3)

			expect(getAudio.mock.calls[0]?.[2]).toBe(0n)
		} finally {
			cleanup()
		}
	})

	it('error in stream sets status to error with the error message', async () => {
		const { capturer, cleanup } = makeCapturer(
			vi.fn<AudioInClient['getAudio']>().mockReturnValue(makeErrorStream('stream failed'))
		)

		try {
			await capturer.start('wav', 3)

			expect(capturer.status).toBe('error')
			expect(capturer.error?.message).toBe('stream failed')
		} finally {
			cleanup()
		}
	})

	it('stop aborts the stream, sets status to done without an error and keeps the chunk received', async () => {
		const getAudio = abortableGetAudio()
		const { capturer, cleanup } = makeCapturer(getAudio)

		try {
			const running = capturer.start('wav', 0)
			await vi.waitFor(() => {
				expect(capturer.chunkCount).toBe(1)
			})

			capturer.stop()
			await running

			expect(getAudio.mock.calls[0]?.[4]?.signal?.aborted).toBe(true)
			expect(capturer.status).toBe('done')
			expect(capturer.error).toBeNull()
			expect(await readDownload(capturer.downloadUrl)).toMatchObject({ bytes: [1, 2, 3] })
		} finally {
			cleanup()
		}
	})

	it('ends the stream and builds no download when torn down mid-capture', async () => {
		const getAudio = abortableGetAudio()
		const { capturer, cleanup } = makeCapturer(getAudio)
		const running = capturer.start('wav', 0)
		await vi.waitFor(() => {
			expect(capturer.chunkCount).toBe(1)
		})

		cleanup()
		await running

		expect(getAudio.mock.calls[0]?.[4]?.signal?.aborted).toBe(true)
		expect(capturer.downloadUrl).toBeUndefined()
	})

	it('drops a second start while a capture is in flight', async () => {
		const getAudio = abortableGetAudio()
		const { capturer, cleanup } = makeCapturer(getAudio)

		try {
			const running = capturer.start('wav', 0)
			await capturer.start('mp3', 0)
			capturer.stop()
			await running

			expect(getAudio).toHaveBeenCalledOnce()
			expect(capturer.codec).toBe('wav')
		} finally {
			cleanup()
		}
	})

	it('clears the old capture and revokes its object URL when a second start follows completion', async () => {
		const revoke = vi.spyOn(URL, 'revokeObjectURL')
		const getAudio = vi
			.fn<AudioInClient['getAudio']>()
			.mockReturnValueOnce(makeChunkStream([new Uint8Array([1, 2, 3]), new Uint8Array([4, 5])]))
			.mockImplementationOnce((_codec, _duration, _timestamp, _extra, options) =>
				makeAbortableStream(options?.signal)
			)
		const { capturer, cleanup } = makeCapturer(getAudio)

		try {
			await capturer.start('wav', 3)
			const firstUrl = capturer.downloadUrl
			const running = capturer.start('wav', 0)
			await vi.waitFor(() => {
				expect(capturer.chunkCount).toBe(1)
			})

			expect(revoke).toHaveBeenCalledWith(firstUrl)
			expect(capturer.downloadUrl).toBeUndefined()
			expect(capturer.totalBytes).toBe(3)

			capturer.stop()
			await running
		} finally {
			cleanup()
		}
	})

	it('does nothing when there is no client', async () => {
		const { capturer, cleanup } = makeCapturer(undefined)

		try {
			await capturer.start('wav', 3)

			expect(capturer.status).toBe('idle')
			expect(capturer.chunkCount).toBe(0)
		} finally {
			cleanup()
		}
	})

	it('builds no download when the stream returns no chunks', async () => {
		const { capturer, cleanup } = makeCapturer(
			vi.fn<AudioInClient['getAudio']>().mockReturnValue(makeChunkStream([]))
		)

		try {
			await capturer.start('wav', 3)

			expect(capturer.status).toBe('done')
			expect(capturer.downloadUrl).toBeUndefined()
		} finally {
			cleanup()
		}
	})
})
