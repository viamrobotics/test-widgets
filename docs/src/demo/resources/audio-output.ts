import { Code, ConnectError } from '@connectrpc/connect'
import type { AudioOutService } from '@viamrobotics/sdk/dist/gen/component/audioout/v1/audioout_connect'
import type { PlayStreamRequest } from '@viamrobotics/sdk/dist/gen/component/audioout/v1/audioout_pb'

import { defineDemoResource } from '../demo-resource'

/** The bundled clip that stands in for whatever audio is sent, under the site's base path. */
const CHIME_PATH = 'demo/chime.wav'

/** Every codec the audio output widgets know, with their default first. */
const SUPPORTED_CODECS = ['pcm16', 'pcm32', 'pcm32_float', 'mp3', 'wav', 'aac', 'opus', 'flac']

const SAMPLE_RATE_HZ = 48_000

const CHANNEL_COUNT = 1

function requireSupportedCodec(codec: string | undefined): void {
	if (codec === undefined || !SUPPORTED_CODECS.includes(codec)) {
		throw new ConnectError(`unsupported audio codec "${codec ?? ''}"`, Code.InvalidArgument)
	}
}

function playbackFailure(cause: unknown): ConnectError {
	const reason = cause instanceof Error ? cause.message : String(cause)
	return new ConnectError(
		`the demo speaker could not play: ${reason}`,
		Code.Internal,
		undefined,
		undefined,
		cause
	)
}

function whenAborted(signal: AbortSignal): Promise<void> {
	return new Promise((resolve) => {
		if (signal.aborted) resolve()
		else signal.addEventListener('abort', () => resolve(), { once: true })
	})
}

/** One speaker. It plays one clip at a time, so a new clip ends the one before it. */
function createChimeSpeaker() {
	let audio: HTMLAudioElement | undefined
	let endClip: ((failure?: ConnectError) => void) | undefined

	function end(failure?: ConnectError): void {
		const ending = endClip
		endClip = undefined
		ending?.(failure)
	}

	function stop(): void {
		audio?.pause()
		end()
	}

	// A failed element keeps its error, so the next clip gets a new one.
	function fail(cause: unknown): void {
		audio = undefined
		end(playbackFailure(cause))
	}

	function createAudio(): HTMLAudioElement {
		const element = new Audio(`${import.meta.env.BASE_URL}${CHIME_PATH}`)
		element.onended = () => end()
		element.onerror = () => fail(element.error?.message || 'the clip did not load')
		return element
	}

	/** Resolves when the clip ends or `signal` aborts, which also stops it. */
	function play(signal: AbortSignal): Promise<void> {
		if (signal.aborted) return Promise.resolve()
		stop()
		const element = (audio ??= createAudio())

		return new Promise((resolve, reject) => {
			function abort(): void {
				if (endClip === settle) stop()
			}

			function settle(failure?: ConnectError): void {
				signal.removeEventListener('abort', abort)
				if (failure === undefined) resolve()
				else reject(failure)
			}

			endClip = settle
			signal.addEventListener('abort', abort)
			element.currentTime = 0
			element.play().catch((error: unknown) => {
				// Pausing rejects the play of a clip that has already settled.
				if (endClip === settle) fail(error)
			})
		})
	}

	return { play }
}

/**
 * The demo audio output. Whatever audio it is sent, it plays one short bundled chime, and each
 * call resolves once the chime ends.
 */
export const demoResource = defineDemoResource<typeof AudioOutService>({
	type: 'component',
	subtype: 'audio_out',
	service: 'viam.component.audioout.v1.AudioOutService',
	create: () => {
		const speaker = createChimeSpeaker()
		const disposal = new AbortController()

		async function playRequests(
			requests: AsyncIterable<PlayStreamRequest>,
			signal: AbortSignal
		): Promise<void> {
			let clip: Promise<void> | undefined

			for await (const { payload } of requests) {
				if (signal.aborted) break
				if (payload.case === 'init') {
					requireSupportedCodec(payload.value.audioInfo?.codec)
				} else if (payload.case === 'audioChunk' && payload.value.audioData.byteLength > 0) {
					if (clip === undefined) {
						clip = speaker.play(signal)
						// The failure is awaited after the stream ends, which may be long after it happens.
						clip.catch(() => {})
					}
				}
			}

			await clip
		}

		return {
			handlers: {
				play: async ({ audioData, audioInfo }, context) => {
					requireSupportedCodec(audioInfo?.codec)
					if (audioData.byteLength === 0) {
						throw new ConnectError('the audio data is empty', Code.InvalidArgument)
					}
					await speaker.play(AbortSignal.any([context.signal, disposal.signal]))
					return {}
				},
				playStream: async (requests, context) => {
					const signal = AbortSignal.any([context.signal, disposal.signal])
					// A stream that is still open cannot be interrupted, so an abort answers without it.
					await Promise.race([playRequests(requests, signal), whenAborted(signal)])
					return {}
				},
				getProperties: () => ({
					supportedCodecs: SUPPORTED_CODECS,
					sampleRateHz: SAMPLE_RATE_HZ,
					numChannels: CHANNEL_COUNT,
				}),
			},
			dispose: () => disposal.abort(),
		}
	},
})
