import { AudioInClient } from '@viamrobotics/sdk'
import { toError } from '#lib/to-error.js'

type CaptureStatus = 'idle' | 'recording' | 'done' | 'error'

interface CaptureAudioInfo {
	codec: string
	sampleRateHz: number
	numChannels: number
}

/** The fields of one returned chunk, without its audio bytes. */
export interface CaptureChunk {
	sequence: number
	byteLength: number
	startTimeNs: bigint
	endTimeNs: bigint
	requestID: string
}

type AudioSource = Pick<AudioInClient, 'getAudio' | 'callOptions'>

export const createAudioCapturer = (client: { current: AudioSource | undefined }) => {
	let captureStatus = $state<CaptureStatus>('idle')
	let captureError = $state<Error | null>(null)
	let captureTotalBytes = $state(0)
	let captureAudioInfo = $state.raw<CaptureAudioInfo>()
	// Appended to in place, since a long capture returns thousands of chunks.
	const captureChunks = $state<CaptureChunk[]>([])
	let captureDownloadUrl = $state<string>()
	let captureAbortController = $state.raw<AbortController>()

	let captureCodec = $state<string>()
	let isTornDown = false

	// Unmounting mid-capture ends the stream, so no chunk is buffered for a widget that is gone.
	$effect(() => {
		return () => {
			isTornDown = true
			captureAbortController?.abort()
			if (captureDownloadUrl) URL.revokeObjectURL(captureDownloadUrl)
		}
	})

	const start = async (codec: string, duration: number, previousTimestamp = 0n) => {
		if (!client.current || captureStatus === 'recording') return

		captureStatus = 'recording'
		captureCodec = codec
		captureError = null
		captureTotalBytes = 0
		captureAudioInfo = undefined
		captureChunks.length = 0

		if (captureDownloadUrl) {
			URL.revokeObjectURL(captureDownloadUrl)
			captureDownloadUrl = undefined
		}

		const controller = new AbortController()
		captureAbortController = controller

		const chunks: Uint8Array[] = []

		try {
			const stream = client.current.getAudio(
				codec,
				duration,
				previousTimestamp,
				{},
				{ ...client.current.callOptions, signal: controller.signal }
			)

			for await (const chunk of stream) {
				chunks.push(chunk.audioData)
				captureTotalBytes += chunk.audioData.byteLength
				if (captureChunks.length === 0 && chunk.audioInfo) {
					const { codec: chunkCodec, sampleRateHz, numChannels } = chunk.audioInfo
					captureAudioInfo = { codec: chunkCodec, sampleRateHz, numChannels }
				}
				captureChunks.push({
					sequence: chunk.sequence,
					byteLength: chunk.audioData.byteLength,
					startTimeNs: chunk.startTimeNs,
					endTimeNs: chunk.endTimeNs,
					requestID: chunk.requestID,
				})
			}

			captureStatus = 'done'
		} catch (error) {
			if (controller.signal.aborted) {
				captureStatus = 'done'
			} else {
				captureStatus = 'error'
				captureError = toError(error)
			}
		} finally {
			captureAbortController = undefined
		}

		if (chunks.length > 0 && !isTornDown) {
			const totalLength = chunks.reduce((sum, c) => sum + c.byteLength, 0)
			const merged = new Uint8Array(totalLength)
			let offset = 0
			for (const chunk of chunks) {
				merged.set(chunk, offset)
				offset += chunk.byteLength
			}

			const mimeTypes: Record<string, string> = {
				mp3: 'audio/mpeg',
				wav: 'audio/wav',
				aac: 'audio/aac',
				opus: 'audio/ogg',
				flac: 'audio/flac',
			}
			const mimeType = mimeTypes[codec] ?? 'audio/octet-stream'
			captureDownloadUrl = URL.createObjectURL(new Blob([merged], { type: mimeType }))
		}
	}

	const stop = () => {
		captureAbortController?.abort()
	}

	return {
		get status() {
			return captureStatus
		},
		get error() {
			return captureError
		},
		get totalBytes() {
			return captureTotalBytes
		},
		get chunkCount() {
			return captureChunks.length
		},
		get audioInfo() {
			return captureAudioInfo
		},
		/** Every chunk the method returned, oldest first. */
		get chunks(): readonly CaptureChunk[] {
			return captureChunks
		},
		get lastChunk() {
			return captureChunks.at(-1)
		},
		/** The codec of the capture the download holds. */
		get codec() {
			return captureCodec
		},
		get downloadUrl() {
			return captureDownloadUrl
		},
		start,
		stop,
	}
}
