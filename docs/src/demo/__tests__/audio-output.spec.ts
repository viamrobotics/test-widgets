import { Code } from '@connectrpc/connect'
import { AudioOutClient, commonApi } from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

const SAMPLE_RATE_HZ = 48_000

const AUDIO_BYTES = new Uint8Array([1, 2, 3, 4])

const PCM16 = new commonApi.AudioInfo({
	codec: 'pcm16',
	sampleRateHz: SAMPLE_RATE_HZ,
	numChannels: 1,
})

const UNKNOWN_CODEC = new commonApi.AudioInfo({ codec: 'ulaw' })

/** Stands in for the browser's audio element, which node does not have. */
class FakeAudio {
	static made: FakeAudio[] = []
	static refusal: Error | undefined

	currentTime = 0
	isPaused = true
	onended: (() => void) | null = null
	onerror: (() => void) | null = null

	constructor(readonly src: string) {
		FakeAudio.made.push(this)
	}

	play(): Promise<void> {
		if (FakeAudio.refusal !== undefined) return Promise.reject(FakeAudio.refusal)
		this.isPaused = false
		return Promise.resolve()
	}

	pause(): void {
		this.isPaused = true
	}

	finish(): void {
		this.isPaused = true
		this.onended?.()
	}
}

async function* chunksOf(...chunks: Uint8Array[]) {
	yield* chunks
}

function watchSettlement(call: Promise<void>) {
	const watched = { isSettled: false, call }
	void call.finally(() => {
		watched.isSettled = true
	})
	return watched
}

async function clipStarted(): Promise<FakeAudio> {
	await vi.waitFor(() => expect(FakeAudio.made[0]?.isPaused).toBe(false))
	return FakeAudio.made[0]!
}

function nextTask(): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, 0))
}

describe('demo audio output', () => {
	let machine: DemoMachine | undefined

	beforeEach(() => {
		FakeAudio.made = []
		FakeAudio.refusal = undefined
		vi.stubGlobal('Audio', FakeAudio)
	})

	afterEach(() => {
		machine?.dispose()
		machine = undefined
		vi.unstubAllGlobals()
	})

	function demoAudioOutput() {
		machine = createDemoMachine()
		return new AudioOutClient(machine.client, demoResourceName('audio-output'))
	}

	it('makes no audio element until something is played', async () => {
		const speaker = demoAudioOutput()

		await speaker.getProperties()

		expect(FakeAudio.made).toHaveLength(0)
	})

	it('reports the codecs, sample rate, and channel count', async () => {
		const speaker = demoAudioOutput()

		const properties = await speaker.getProperties()

		expect(properties.supportedCodecs).toEqual(expect.arrayContaining(['pcm16', 'mp3', 'wav']))
		expect(properties.sampleRateHz).toBe(SAMPLE_RATE_HZ)
		expect(properties.numChannels).toBe(1)
	})

	it('keeps Play pending until the clip ends', async () => {
		const speaker = demoAudioOutput()

		const play = watchSettlement(speaker.play(AUDIO_BYTES, PCM16))
		const audio = await clipStarted()
		await nextTask()

		expect(audio.src).toMatch(/demo\/chime\.wav$/u)
		expect(play.isSettled).toBe(false)
		audio.finish()
		await expect(play.call).resolves.toBeUndefined()
	})

	it('starts the clip on the first chunk and waits for the stream and the clip', async () => {
		const speaker = demoAudioOutput()
		let closeStream = () => {}
		const closed = new Promise<void>((resolve) => {
			closeStream = resolve
		})
		async function* openChunks() {
			yield AUDIO_BYTES
			await closed
		}

		const stream = watchSettlement(speaker.playStream(PCM16, openChunks()))
		const audio = await clipStarted()
		audio.finish()
		await nextTask()

		expect(stream.isSettled).toBe(false)
		closeStream()
		await expect(stream.call).resolves.toBeUndefined()
		expect(FakeAudio.made).toHaveLength(1)
	})

	it('keeps PlayStream pending after the stream ends until the clip ends', async () => {
		const speaker = demoAudioOutput()

		const stream = watchSettlement(speaker.playStream(PCM16, chunksOf(AUDIO_BYTES, AUDIO_BYTES)))
		const audio = await clipStarted()
		await nextTask()

		expect(stream.isSettled).toBe(false)
		audio.finish()
		await expect(stream.call).resolves.toBeUndefined()
	})

	it('plays nothing for a stream with no audio', async () => {
		const speaker = demoAudioOutput()

		await speaker.playStream(PCM16, chunksOf())

		expect(FakeAudio.made).toHaveLength(0)
	})

	it('pauses the clip and settles Play on dispose', async () => {
		const speaker = demoAudioOutput()
		const play = speaker.play(AUDIO_BYTES, PCM16)
		const audio = await clipStarted()

		machine?.dispose()

		await expect(play).resolves.toBeUndefined()
		expect(audio.isPaused).toBe(true)
	})

	it('settles a PlayStream whose stream is still open on dispose', async () => {
		const speaker = demoAudioOutput()
		async function* endlessChunks() {
			yield AUDIO_BYTES
			await new Promise<never>(() => {})
		}
		const stream = speaker.playStream(PCM16, endlessChunks())
		const audio = await clipStarted()

		machine?.dispose()

		await expect(stream).resolves.toBeUndefined()
		expect(audio.isPaused).toBe(true)
	})

	it('rejects an unsupported codec', async () => {
		const speaker = demoAudioOutput()

		await expect(speaker.play(AUDIO_BYTES, UNKNOWN_CODEC)).rejects.toMatchObject({
			code: Code.InvalidArgument,
		})
		await expect(speaker.playStream(UNKNOWN_CODEC, chunksOf(AUDIO_BYTES))).rejects.toMatchObject({
			code: Code.InvalidArgument,
		})
		expect(FakeAudio.made).toHaveLength(0)
	})

	it('rejects empty audio data', async () => {
		const speaker = demoAudioOutput()

		await expect(speaker.play(new Uint8Array(), PCM16)).rejects.toMatchObject({
			code: Code.InvalidArgument,
		})
		expect(FakeAudio.made).toHaveLength(0)
	})

	it('answers a refused playback with its cause', async () => {
		const speaker = demoAudioOutput()
		FakeAudio.refusal = new Error('play() needs a user gesture')

		await expect(speaker.play(AUDIO_BYTES, PCM16)).rejects.toThrow('play() needs a user gesture')
		await expect(speaker.playStream(PCM16, chunksOf(AUDIO_BYTES))).rejects.toThrow(
			'play() needs a user gesture'
		)
	})
})
