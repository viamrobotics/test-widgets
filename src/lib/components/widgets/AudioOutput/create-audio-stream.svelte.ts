import { AudioOutClient, commonApi } from '@viamrobotics/sdk'
import { toError } from '#lib/to-error.js'

import type { AudioFormat } from '../AudioInput/audio-format.ts'

import { type ChunkQueue, createChunkQueue } from './create-chunk-queue.ts'
import { createMicrophoneStreamer } from './create-microphone-streamer.ts'

const FILE_CHUNK_BYTES = 8192

const ELAPSED_TICK_MS = 1000

type StreamStatus = 'idle' | 'streaming' | 'done' | 'error'

type AudioStreamSink = Pick<AudioOutClient, 'playStream'>

type StreamSource = { kind: 'file'; audioData: Uint8Array } | { kind: 'microphone' }

interface StreamRun {
	queue: ChunkQueue
	isMicrophone: boolean
	timer: ReturnType<typeof setInterval>
	ended: Promise<void>
	markEnded: () => void
}

/**
 * One audio stream at a time through `PlayStream`, from a file or the microphone. `stop`, `finish`,
 * and unmount end the running stream. Every stream has its own queue, so a stream started after a
 * stopped one never receives the stopped one's chunks.
 */
export function createAudioStream(client: { current: AudioStreamSink | undefined }) {
	let status = $state<StreamStatus>('idle')
	let streamError = $state<Error | null>(null)
	let sentBytes = $state(0)
	let elapsedSeconds = $state(0)

	let run: StreamRun | undefined

	const recorder = createMicrophoneStreamer((chunk) => run?.queue.push(chunk))

	function endRun(ending: StreamRun) {
		clearInterval(ending.timer)
		ending.markEnded()
		if (ending.isMicrophone) recorder.release()
		if (run === ending) run = undefined
	}

	function stop() {
		const ending = run
		if (ending === undefined) return
		ending.queue.abort()
		endRun(ending)
		status = 'done'
	}

	function finish() {
		const finishing = run
		if (finishing === undefined) return
		if (finishing.isMicrophone) recorder.release()
		finishing.queue.close()
	}

	// A microphone that cannot open ends the stream it was meant to feed.
	$effect(() => {
		if (recorder.error === null || run === undefined) return
		const failure = recorder.error
		stop()
		status = 'error'
		streamError = failure
	})

	function beginRun(isMicrophone: boolean): StreamRun {
		sentBytes = 0
		elapsedSeconds = 0
		streamError = null
		status = 'streaming'

		const startedAt = Date.now()
		let markEnded = () => {}
		const ended = new Promise<void>((resolve) => {
			markEnded = resolve
		})

		const beginning: StreamRun = {
			ended,
			markEnded,
			queue: createChunkQueue((chunk) => {
				sentBytes += chunk.byteLength
			}),
			isMicrophone,
			timer: setInterval(() => {
				elapsedSeconds = Math.floor((Date.now() - startedAt) / ELAPSED_TICK_MS)
			}, ELAPSED_TICK_MS),
		}

		run = beginning
		return beginning
	}

	function watchPlayStream(watched: StreamRun, call: Promise<void>) {
		call
			.then(() => {
				if (run !== watched) return
				endRun(watched)
				status = 'done'
			})
			.catch((error: unknown) => {
				if (run !== watched) return
				endRun(watched)
				status = 'error'
				streamError = toError(error)
			})
	}

	function feedFile(feeding: StreamRun, audioData: Uint8Array) {
		for (let offset = 0; offset < audioData.byteLength; offset += FILE_CHUNK_BYTES) {
			feeding.queue.push(audioData.slice(offset, offset + FILE_CHUNK_BYTES))
		}

		feeding.queue.close()
	}

	function start(format: AudioFormat, source: StreamSource): Promise<void> {
		const sink = client.current
		if (sink === undefined || run !== undefined) return Promise.resolve()

		const starting = beginRun(source.kind === 'microphone')
		watchPlayStream(
			starting,
			sink.playStream(commonApi.AudioInfo.fromJson({ ...format }), starting.queue.chunks)
		)

		if (source.kind === 'microphone') recorder.press(format.sampleRateHz)
		else feedFile(starting, source.audioData)

		return starting.ended
	}

	$effect(() => stop)

	return {
		get status() {
			return status
		},
		get error() {
			return streamError
		},
		get sentBytes() {
			return sentBytes
		},
		get elapsedSeconds() {
			return elapsedSeconds
		},
		// Returns a promise that settles when the stream ends, or an already settled one when none began.
		start,
		// Drops the chunks the call has not read.
		stop,
		// Ends once the call reads the queued chunks. Status stays streaming until the call settles.
		finish,
	}
}
