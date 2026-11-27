import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { AudioOutClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import { renderInPane } from '#lib/components/__tests__/__fixtures__/render-in-pane.js'
import {
	stageQuery,
	stubClient,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest'
import { userEvent as browserUserEvent } from 'vitest/browser'

import Subject from '../PlayStreamWidget.svelte'
import { chooseFile } from './__fixtures__/choose-file.ts'
import { createOscillatorMicrophones } from './__fixtures__/create-oscillator-microphones.ts'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

interface StreamCall {
	received: Uint8Array[]
	isEnded: boolean
}

const BYTES = new Uint8Array([1, 2, 3, 4])
const THREE_KB_BYTES = new Uint8Array(3000).fill(7)
const CHUNK_BYTES = 8192
const INT16_HALF_SCALE = 16_384
const COUNT_HINT = 'Enter a whole number of at least 1.'
const MICROPHONE_FORMAT_MESSAGE = 'The microphone streams pcm16 with 1 channel'

let playStream: Mock<AudioOutClient['playStream']>
let calls: StreamCall[]
// Resolves once playStream has read a chunk past half scale.
let streamHeard = Promise.withResolvers<void>()

const collectChunks: AudioOutClient['playStream'] = async (_info, chunks) => {
	const call: StreamCall = { received: [], isEnded: false }
	calls.push(call)
	for await (const chunk of chunks) {
		call.received.push(chunk)
		if (peakOf([chunk]) > INT16_HALF_SCALE) streamHeard.resolve()
	}
	call.isEnded = true
}

const holdMicrophoneOpen = () =>
	vi
		.spyOn(navigator.mediaDevices, 'getUserMedia')
		.mockReturnValue(new Promise<MediaStream>(() => undefined))

const microphones = createOscillatorMicrophones()

const peakOf = (chunks: Uint8Array[]) => {
	let peak = 0
	for (const chunk of chunks) {
		const view = new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength)
		for (let offset = 0; offset + 1 < chunk.byteLength; offset += 2) {
			peak = Math.max(peak, Math.abs(view.getInt16(offset, true)))
		}
	}
	return peak
}

const flushMacrotask = () =>
	new Promise<void>((resolve) => {
		setTimeout(resolve)
	})

const renderSubject = () =>
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-audio' } },
	})

const chooseStreamFile = async (file: File) => {
	await userEvent.click(screen.getByRole('radio', { name: 'File' }))
	await chooseFile(file)
}

const wavFile = (bytes = BYTES) => new File([bytes], 'clip.wav', { type: 'audio/wav' })

const startButton = () => screen.getByRole('button', { name: 'Start stream' })
const stopButton = () => screen.getByRole('button', { name: 'Stop' })
const sampleRateField = () => screen.getByRole('spinbutton', { name: /Sample rate/u })
const channelsField = () => screen.getByRole('spinbutton', { name: /Channels/u })
const statusLine = () => screen.getByTestId('status-line')

const startMicrophoneStream = async () => {
	await userEvent.click(startButton())
	await waitFor(() => {
		expect(stopButton()).not.toBeDisabled()
	})
}

const expectHeldBack = (button: HTMLElement, reason: string) => {
	expect(button, 'the held-back button').toBeDisabled()
	expect(button, 'a native disabled attribute').not.toHaveAttribute('disabled')
	expect(button, 'a busy mark').not.toHaveAttribute('aria-busy')
	expect(button, 'the reason').toHaveAccessibleDescription(expect.stringContaining(reason))
}

describe('AudioOutput PlayStream widget', () => {
	beforeEach(() => {
		stageQuery(AudioOutClient, 'getProperties', {
			data: { supportedCodecs: [], sampleRateHz: 0, numChannels: 0 },
		})
		calls = []
		streamHeard = Promise.withResolvers<void>()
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
		expect(calls[0]?.received).toEqual([BYTES])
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

		await chooseStreamFile(wavFile(THREE_KB_BYTES))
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

		await streamHeard.promise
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
		expect(calls[1]?.received).toEqual([BYTES])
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
		read.resolve(BYTES.buffer)
		await flushMacrotask()

		expect(playStream).not.toHaveBeenCalled()
	})

	it('shows the unsupported file message once', async () => {
		renderSubject()

		await chooseStreamFile(new File([BYTES], 'notes.txt', { type: 'text/plain' }))

		expect(screen.getAllByText('Unsupported audio format')).toHaveLength(1)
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

		expect(screen.getByText('Choose an audio file to stream')).toBeInTheDocument()
		expect(sampleRateField()).toHaveAccessibleDescription(expect.stringContaining(COUNT_HINT))
	})

	it('holds Start stream back with the message for an unsupported file', async () => {
		renderSubject()

		await chooseStreamFile(new File([BYTES], 'notes.txt', { type: 'text/plain' }))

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

		expect(screen.getByText(MICROPHONE_FORMAT_MESSAGE)).toBeInTheDocument()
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
			name: 'PlayStream: 1 error, copy to clipboard',
		})
		await fireEvent.focusIn(indicator)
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
})
