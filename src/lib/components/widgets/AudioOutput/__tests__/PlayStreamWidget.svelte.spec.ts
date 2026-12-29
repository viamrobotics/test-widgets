import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { AudioOutClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { isWholeOnRowOf } from '#lib/components/__tests__/fixtures/is-whole-on-row-of.js'
import { statusLine, stopButton } from '#lib/components/__tests__/fixtures/locators.js'
import { renderInPane } from '#lib/components/__tests__/fixtures/render-in-pane.js'
import {
	stageQuery,
	stubClient,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest'
import { userEvent as browserUserEvent } from 'vitest/browser'

import Subject from '../PlayStreamWidget.svelte'
import { channelsField, sampleRateField, startButton } from './fixtures/audio-output-locators.ts'
import { chooseFile } from './fixtures/choose-file.ts'
import { createOscillatorMicrophones } from './fixtures/create-oscillator-microphones.ts'

const audioBytes = new Uint8Array([1, 2, 3, 4])

const threeKbBytes = new Uint8Array(3000).fill(7)

const CHUNK_BYTES = 8192

const INT16_HALF_SCALE = 16_384

const COUNT_HINT = 'Enter a whole number of at least 1.'

const MICROPHONE_FORMAT_MESSAGE = 'The microphone streams pcm16 with 1 channel'

let playStream: Mock<AudioOutClient['playStream']>

let calls: StreamCall[]

let streamReadChunkPastHalfScale = Promise.withResolvers<void>()

const microphones = createOscillatorMicrophones()

interface StreamCall {
	received: Uint8Array[]
	isEnded: boolean
}

async function collectChunks(
	_info: Parameters<AudioOutClient['playStream']>[0],
	chunks: AsyncIterable<Uint8Array>
) {
	const call: StreamCall = { received: [], isEnded: false }
	calls.push(call)
	for await (const chunk of chunks) {
		call.received.push(chunk)
		if (peakOf([chunk]) > INT16_HALF_SCALE) streamReadChunkPastHalfScale.resolve()
	}

	call.isEnded = true
}

function holdMicrophoneOpen() {
	vi.spyOn(navigator.mediaDevices, 'getUserMedia').mockReturnValue(
		new Promise<MediaStream>(() => undefined)
	)
}

function peakOf(chunks: Uint8Array[]) {
	let peak = 0
	for (const chunk of chunks) {
		const view = new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength)
		for (let offset = 0; offset + 1 < chunk.byteLength; offset += 2) {
			peak = Math.max(peak, Math.abs(view.getInt16(offset, true)))
		}
	}

	return peak
}

function flushMacrotask() {
	return new Promise<void>((resolve) => {
		setTimeout(resolve)
	})
}

function renderSubject() {
	return render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-audio' } },
	})
}

async function chooseStreamFile(file: File) {
	await userEvent.click(screen.getByRole('radio', { name: 'File' }))
	await chooseFile(file)
}

function wavFile(bytes = audioBytes) {
	return new File([bytes], 'clip.wav', { type: 'audio/wav' })
}

async function startMicrophoneStream() {
	await userEvent.click(startButton())
	await waitFor(() => {
		expect(stopButton()).not.toBeDisabled()
	})
}

function expectHeldBack(button: HTMLElement, reason: string) {
	expect(button, 'the held-back button').toBeDisabled()
	expect(button, 'a native disabled attribute').not.toHaveAttribute('disabled')
	expect(button, 'a busy mark').not.toHaveAttribute('aria-busy')
	expect(button, 'the reason').toHaveAccessibleDescription(expect.stringContaining(reason))
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('AudioOutput PlayStream widget', () => {
	beforeEach(() => {
		stageQuery(AudioOutClient, 'getProperties', {
			data: { supportedCodecs: [], sampleRateHz: 0, numChannels: 0 },
		})

		calls = []
		streamReadChunkPastHalfScale = Promise.withResolvers<void>()
		playStream = vi.fn<AudioOutClient['playStream']>(collectChunks)
		stubClient(AudioOutClient, { playStream })
	})

	afterEach(async () => {
		await microphones.close()
	})

	it('starts on the Microphone source', () => {
		renderSubject()

		expect(screen.getByRole('radio', { name: 'Microphone' })).toBeChecked()
	})

	it('holds Stop back while no stream is running', () => {
		renderSubject()

		expectHeldBack(stopButton(), 'No stream is running.')
	})

	it('leaves Start stream enabled on the microphone', () => {
		renderSubject()

		expect(startButton()).not.toBeDisabled()
	})

	it('streams a file to playStream with its AudioInfo', async () => {
		renderSubject()

		await chooseStreamFile(wavFile())
		await userEvent.click(startButton())

		await waitFor(() => {
			expect(playStream).toHaveBeenCalledTimes(1)
		})

		expect(playStream.mock.calls[0]?.[0]).toMatchObject({
			codec: 'wav',
			sampleRateHz: 48_000,
			numChannels: 1,
		})
	})

	it('streams the file bytes as chunks', async () => {
		renderSubject()

		await chooseStreamFile(wavFile())
		await userEvent.click(startButton())

		await waitFor(() => {
			expect(calls[0]?.isEnded).toBe(true)
		})

		expect(calls[0]?.received).toEqual([audioBytes])
	})

	it('cuts a file larger than 8192 bytes into chunks of at most 8192 bytes', async () => {
		renderSubject()

		await chooseStreamFile(wavFile(new Uint8Array(20_000)))
		await userEvent.click(startButton())

		await waitFor(() => {
			expect(calls[0]?.isEnded).toBe(true)
		})

		expect(
			calls[0]?.received.map((chunk) => chunk.byteLength),
			'the chunk size of the file feed'
		).toEqual([CHUNK_BYTES, CHUNK_BYTES, 20_000 - 2 * CHUNK_BYTES])
	})

	it('reads the bytes sent in kilobytes', async () => {
		renderSubject()

		await chooseStreamFile(wavFile(threeKbBytes))
		await userEvent.click(startButton())

		await waitFor(() => {
			expect(screen.getByRole('group', { name: 'Sent' })).toHaveTextContent('3 KB')
		})
	})

	it('streams chunks the microphone captured to playStream', async () => {
		await browserUserEvent.click(document.body)
		vi.spyOn(navigator.mediaDevices, 'getUserMedia').mockImplementation(microphones.open)
		renderSubject()

		await userEvent.click(startButton())

		await streamReadChunkPastHalfScale.promise
		expect(
			peakOf(calls[0]?.received ?? []),
			'the full scale oscillator reaches past half scale'
		).toBeGreaterThan(INT16_HALF_SCALE)
	})

	it('ends the stream with Stream failed when the microphone is denied', async () => {
		vi.spyOn(navigator.mediaDevices, 'getUserMedia').mockRejectedValue(
			new DOMException('Permission denied', 'NotAllowedError')
		)

		renderSubject()

		await userEvent.click(startButton())

		await waitFor(() => {
			expect(statusLine()).toHaveTextContent('Stream failed')
		})

		await waitFor(() => {
			expect(calls[0]?.isEnded, 'the stream the microphone was to feed').toBe(true)
		})
	})

	it('ends the stream on Stop', async () => {
		holdMicrophoneOpen()
		renderSubject()
		await startMicrophoneStream()
		expect(calls[0]?.isEnded).toBe(false)

		await userEvent.click(stopButton())

		await waitFor(() => {
			expect(calls[0]?.isEnded).toBe(true)
		})

		expect(startButton()).not.toBeDisabled()
		expect(stopButton()).toBeDisabled()
	})

	it('ends the stream on unmount', async () => {
		holdMicrophoneOpen()
		const { unmount } = renderSubject()
		await startMicrophoneStream()
		expect(calls[0]?.isEnded).toBe(false)

		unmount()

		await waitFor(() => {
			expect(calls[0]?.isEnded).toBe(true)
		})
	})

	it('ignores a press of Start stream while a stream is running', async () => {
		holdMicrophoneOpen()
		renderSubject()
		await startMicrophoneStream()

		await userEvent.click(startButton())

		expect(playStream).toHaveBeenCalledTimes(1)
	})

	it('gives a stream started after a stopped one only its own chunks', async () => {
		holdMicrophoneOpen()
		renderSubject()
		await startMicrophoneStream()
		await userEvent.click(stopButton())
		await waitFor(() => {
			expect(calls[0]?.isEnded).toBe(true)
		})

		await chooseStreamFile(wavFile())
		await userEvent.click(startButton())

		await waitFor(() => {
			expect(calls[1]?.isEnded).toBe(true)
		})

		expect(calls[0]?.received).toEqual([])
		expect(calls[1]?.received).toEqual([audioBytes])
	})

	it('drops the chunks the call has not read on Stop', async () => {
		const reading = Promise.withResolvers<undefined>()
		playStream.mockImplementation(async (info, chunks) => {
			await reading.promise
			await collectChunks(info, chunks)
		})

		renderSubject()
		await chooseStreamFile(wavFile())
		await userEvent.click(startButton())
		await waitFor(() => {
			expect(stopButton()).not.toBeDisabled()
		})

		await userEvent.click(stopButton())

		reading.resolve(undefined)

		await waitFor(() => {
			expect(calls[0]?.isEnded).toBe(true)
		})

		expect(calls[0]?.received).toEqual([])
	})

	it('leaves the status done when a stopped stream rejects afterwards', async () => {
		holdMicrophoneOpen()
		const call = Promise.withResolvers<undefined>()
		playStream.mockReturnValue(call.promise)
		renderSubject()
		await startMicrophoneStream()
		await userEvent.click(stopButton())

		call.reject(new Error('stream aborted'))
		await flushMacrotask()

		expect(statusLine().textContent.trim(), 'no Stream failed').toBe('')
		expect(
			screen.queryByRole('button', { name: /PlayStream: 1 error/u }),
			'the error indicator'
		).not.toBeInTheDocument()

		expect(startButton()).not.toBeDisabled()
	})

	it('starts no stream when the widget unmounts during the file read', async () => {
		const read = Promise.withResolvers<ArrayBuffer>()
		const file = wavFile()
		vi.spyOn(file, 'arrayBuffer').mockReturnValue(read.promise)
		const { unmount } = renderSubject()
		await chooseStreamFile(file)
		await userEvent.click(startButton())

		unmount()
		read.resolve(audioBytes.buffer)
		await flushMacrotask()

		expect(playStream).not.toHaveBeenCalled()
	})

	it('describes the file field with the unsupported file message', async () => {
		renderSubject()

		await chooseStreamFile(new File([audioBytes], 'notes.txt', { type: 'text/plain' }))

		expect(screen.getByLabelText('Audio file')).toHaveAccessibleDescription(
			'Unsupported audio format'
		)
	})

	it('describes an invalid channel count on its own field', async () => {
		renderSubject()

		await userEvent.clear(channelsField())

		expect(channelsField()).toHaveAccessibleDescription(COUNT_HINT)
	})

	it('describes an invalid sample rate on its own field while the file message leads', async () => {
		renderSubject()
		await userEvent.click(screen.getByRole('radio', { name: 'File' }))

		await userEvent.clear(sampleRateField())

		expectHeldBack(startButton(), 'Choose an audio file to stream')
		expect(sampleRateField()).toHaveAccessibleDescription(expect.stringContaining(COUNT_HINT))
	})

	it('holds Start stream back with the message for an unsupported file', async () => {
		renderSubject()

		await chooseStreamFile(new File([audioBytes], 'notes.txt', { type: 'text/plain' }))

		expectHeldBack(startButton(), 'Unsupported audio format')
		expect(screen.getByLabelText('Audio file')).toBeInvalid()
	})

	it('holds Start stream back with the message for an invalid sample rate', async () => {
		renderSubject()

		await userEvent.clear(sampleRateField())

		expectHeldBack(startButton(), 'Sample rate and channels must be whole numbers of at least 1')
		expect(sampleRateField()).toBeInvalid()
	})

	it('holds Start stream back with the microphone format message for two channels', async () => {
		renderSubject()

		await userEvent.clear(channelsField())
		await userEvent.type(channelsField(), '2')

		expectHeldBack(startButton(), MICROPHONE_FORMAT_MESSAGE)
	})

	it('holds Start stream back with the microphone format message for a codec other than pcm16', async () => {
		stageQuery(AudioOutClient, 'getProperties', {
			data: { supportedCodecs: ['pcm16', 'wav'], sampleRateHz: 48_000, numChannels: 1 },
		})

		renderSubject()

		await userEvent.click(screen.getByRole('combobox', { name: 'Codec' }))
		await userEvent.click(screen.getByRole('option', { name: 'wav' }))

		expectHeldBack(startButton(), MICROPHONE_FORMAT_MESSAGE)
	})

	it('reports a failed stream to the indicator only', async () => {
		playStream.mockRejectedValue(new Error('no sink'))
		renderSubject()

		await chooseStreamFile(wavFile())
		await userEvent.click(startButton())

		const indicator = await screen.findByRole('button', {
			name: 'PlayStream: 1 error, show details',
		})

		await fireEvent.click(indicator)
		expect(screen.getAllByText(/no sink/iu)).toHaveLength(1)
	})

	it('writes Stream failed to the status line when the stream rejects', async () => {
		playStream.mockRejectedValue(new Error('no sink'))
		renderSubject()

		await chooseStreamFile(wavFile())
		await userEvent.click(startButton())

		await waitFor(() => {
			expect(statusLine()).toHaveTextContent('Stream failed')
		})
		expect(statusLine()).toHaveClass('text-danger-dark')

		playStream.mockReturnValue(new Promise(() => {}))
		await userEvent.click(startButton())

		await waitFor(() => expect(statusLine()).toHaveTextContent('Streaming.'))
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it('writes Stream failed to the status line when the file read rejects', async () => {
		const file = wavFile()
		vi.spyOn(file, 'arrayBuffer').mockRejectedValue(new Error('unreadable'))
		renderSubject()
		await chooseStreamFile(file)

		await userEvent.click(startButton())

		await waitFor(() => {
			expect(statusLine()).toHaveTextContent('Stream failed')
		})

		expect(playStream).not.toHaveBeenCalled()
	})

	it('keeps the root within the pane while a stream shows its readouts', async () => {
		holdMicrophoneOpen()
		const { root } = await renderInPane(Subject)

		await userEvent.click(startButton())

		await waitFor(() => {
			expect(
				screen.getByRole('group', { name: 'Elapsed' }),
				'the readouts of a stream'
			).toBeVisible()
		})

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
	})

	it('shows a failure whole on the row of its button', async () => {
		vi.spyOn(navigator.mediaDevices, 'getUserMedia').mockRejectedValue(
			new DOMException('Permission denied', 'NotAllowedError')
		)
		await renderInPane(Subject)
		await userEvent.click(startButton())
		await expect
			.poll(() => screen.getByTestId('status-line').textContent.trim())
			.toBe('Stream failed')

		expect(isWholeOnRowOf(screen.getByTestId('status-line'), startButton())).toBe(true)
	})
})
