import { Code, ConnectError, type HandlerContext } from '@connectrpc/connect'
import type { AudioInService } from '@viamrobotics/sdk/dist/gen/component/audioin/v1/audioin_connect'

import { defineDemoResource } from '../demo-resource'

const SAMPLE_RATE_HZ = 48_000
const CHANNEL_COUNT = 1

const TONE_FREQUENCY_HZ = 440

// Listen plays the tone out loud, so it stays far below full scale.
const TONE_PEAK = 0.1

const CHUNK_FRAMES = 4800

// One chunk of slack, so a late timer does not leave a gap in Listen's playback.
const LEAD_MS = 100

const MILLISECONDS_PER_SECOND = 1000
const NANOSECONDS_PER_MILLISECOND = 1_000_000n
const NANOSECONDS_PER_SECOND = 1_000_000_000n

const INT16_MAX = 32_767
const LITTLE_ENDIAN = true

interface SampleEncoder {
	readonly bytesPerSample: number
	/** Writes a sample from -1 to 1 at the byte offset. */
	readonly write: (view: DataView, offset: number, sample: number) => void
}

const SAMPLE_ENCODERS: ReadonlyMap<string, SampleEncoder> = new Map([
	[
		'pcm16',
		{
			bytesPerSample: 2,
			write: (view, offset, sample) => {
				view.setInt16(offset, Math.round(sample * INT16_MAX), LITTLE_ENDIAN)
			},
		},
	],
	[
		'pcm32_float',
		{
			bytesPerSample: 4,
			write: (view, offset, sample) => {
				view.setFloat32(offset, sample, LITTLE_ENDIAN)
			},
		},
	],
])

function requireEncoder(codec: string): SampleEncoder {
	const encoder = SAMPLE_ENCODERS.get(codec)
	if (encoder === undefined) {
		throw new ConnectError(`unsupported codec "${codec}"`, Code.InvalidArgument)
	}
	return encoder
}

/** The tone's bytes from `firstFrame`, so consecutive chunks join with no jump in phase. */
function encodeTone(encoder: SampleEncoder, firstFrame: number, frameCount: number): Uint8Array {
	const bytes = new Uint8Array(frameCount * encoder.bytesPerSample)
	const view = new DataView(bytes.buffer)
	for (let frame = 0; frame < frameCount; frame++) {
		const seconds = (firstFrame + frame) / SAMPLE_RATE_HZ
		const sample = TONE_PEAK * Math.sin(2 * Math.PI * TONE_FREQUENCY_HZ * seconds)
		encoder.write(view, frame * encoder.bytesPerSample, sample)
	}
	return bytes
}

function framesToMilliseconds(frames: number): number {
	return (frames / SAMPLE_RATE_HZ) * MILLISECONDS_PER_SECOND
}

function framesToNanoseconds(frames: number): bigint {
	return (BigInt(frames) * NANOSECONDS_PER_SECOND) / BigInt(SAMPLE_RATE_HZ)
}

/** Resolves after the delay, or as soon as the signal aborts, which also clears the timer. */
function pause(delayMs: number, signal: AbortSignal): Promise<void> {
	return new Promise((resolve) => {
		if (signal.aborted) {
			resolve()
			return
		}

		const finish = (): void => {
			clearTimeout(timer)
			signal.removeEventListener('abort', finish)
			resolve()
		}
		const timer = setTimeout(finish, delayMs)
		signal.addEventListener('abort', finish)
	})
}

/**
 * The demo audio input, a quiet sine tone. `GetAudio` sends PCM chunks at real time, for the
 * requested duration or, at duration 0, until the caller aborts or the machine is disposed. A
 * previous timestamp sets where the new stream's timestamps resume from.
 */
export const demoResource = defineDemoResource<typeof AudioInService>({
	type: 'component',
	subtype: 'audio_in',
	service: 'viam.component.audioin.v1.AudioInService',
	create: () => {
		const disposal = new AbortController()
		let streamCount = 0

		async function* getAudio(
			request: {
				codec: string
				durationSeconds: number
				requestId: string
				previousTimestampNanoseconds: bigint
			},
			context: HandlerContext
		) {
			const encoder = requireEncoder(request.codec)
			streamCount += 1
			// The SDK sends no request id, so the device names the stream itself.
			const requestId = request.requestId || `demo-audio-request-${String(streamCount)}`
			const signal = AbortSignal.any([context.signal, disposal.signal])
			const totalFrames =
				request.durationSeconds === 0
					? Number.POSITIVE_INFINITY
					: Math.round(request.durationSeconds * SAMPLE_RATE_HZ)
			const startedAtMs = Date.now()
			const startNanoseconds =
				request.previousTimestampNanoseconds === 0n
					? BigInt(startedAtMs) * NANOSECONDS_PER_MILLISECOND
					: request.previousTimestampNanoseconds

			let sequence = 0
			for (let firstFrame = 0; firstFrame < totalFrames; firstFrame += CHUNK_FRAMES) {
				const dueAtMs = startedAtMs + framesToMilliseconds(firstFrame) - LEAD_MS
				const delayMs = dueAtMs - Date.now()
				if (delayMs > 0) {
					await pause(delayMs, signal)
				}
				if (signal.aborted) {
					return
				}

				const frameCount = Math.min(CHUNK_FRAMES, totalFrames - firstFrame)
				yield {
					requestId,
					audio: {
						audioData: encodeTone(encoder, firstFrame, frameCount),
						audioInfo: {
							codec: request.codec,
							sampleRateHz: SAMPLE_RATE_HZ,
							numChannels: CHANNEL_COUNT,
						},
						sequence,
						startTimestampNanoseconds: startNanoseconds + framesToNanoseconds(firstFrame),
						endTimestampNanoseconds:
							startNanoseconds + framesToNanoseconds(firstFrame + frameCount),
					},
				}
				sequence += 1
			}
		}

		return {
			handlers: {
				getAudio,
				getProperties: () => ({
					supportedCodecs: [...SAMPLE_ENCODERS.keys()],
					sampleRateHz: SAMPLE_RATE_HZ,
					numChannels: CHANNEL_COUNT,
				}),
			},
			dispose: () => {
				disposal.abort()
			},
		}
	},
})
