import type { AudioChunk } from '@viamrobotics/sdk'

import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { AudioInClient, commonApi } from '@viamrobotics/sdk'
import {
	stageQuery,
	stubClient,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetAudioWidget.svelte'
import { makeChunk } from './fixtures/make-chunk.ts'

let getAudio: ReturnType<typeof stubGetAudio>

async function* twoChunks() {
	const audioInfo = new commonApi.AudioInfo({
		codec: 'pcm16',
		sampleRateHz: 48_000,
		numChannels: 2,
	})

	yield makeChunk(new Uint8Array(1024), { audioInfo, endTimeNs: 111n })
	yield makeChunk(new Uint8Array(1024), { audioInfo, endTimeNs: 222n })
}

function holdsUntilAborted(signal: AbortSignal | undefined) {
	return new Promise<never>((_, reject) => {
		signal?.addEventListener('abort', () => {
			reject(signal.reason)
		})
	})
}

function stubGetAudio(getAudio: AudioInClient['getAudio']) {
	const spy = vi.fn(getAudio)
	stubClient(AudioInClient, { getAudio: spy })
	return spy
}

function stageProperties(supportedCodecs: string[]) {
	stageQuery(AudioInClient, 'getProperties', {
		data: { supportedCodecs, sampleRateHz: 48_000, numChannels: 2 },
	})
}

function renderSubject() {
	render(Subject, { props: { partID: 'test-part', resourceName: 'test-audio' } })
}

function startButton() {
	return screen.getByRole('button', { name: 'Start capture' })
}

function timestampField() {
	return screen.getByRole('textbox', { name: /Previous timestamp/u })
}

function durationField() {
	return screen.getByRole('spinbutton', { name: /Duration/u })
}

function readout(section: string, label: string) {
	return within(screen.getByRole('group', { name: section }))
		.getByRole('group', { name: label })
		.textContent.replaceAll(/\s+/gu, ' ')
		.trim()
}

async function pickCodec(codec: string) {
	await userEvent.click(screen.getByRole('combobox', { name: 'Codec' }))
	await userEvent.click(await screen.findByRole('option', { name: codec }))
}

async function readDownload(link: HTMLElement) {
	const response = await fetch(link.getAttribute('href') ?? '')
	const blob = await response.blob()
	return { bytes: [...new Uint8Array(await blob.arrayBuffer())], type: blob.type }
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Audio input GetAudio widget', () => {
	beforeEach(() => {
		getAudio = stubGetAudio(() => twoChunks())
		stageProperties([])
	})

	it('starts with a Duration of 3 and an empty Previous timestamp', () => {
		renderSubject()

		expect(durationField()).toHaveValue(3)
		expect(timestampField()).toHaveValue('')
	})

	it('offers Start capture with nothing holding it back', () => {
		renderSubject()

		expect(startButton()).toBeEnabled()
		expect(startButton()).not.toHaveAttribute('disabled')
		expect(startButton()).not.toHaveAccessibleDescription()
	})

	it('offers pcm16 when GetProperties lists no codecs', () => {
		renderSubject()

		expect(screen.getByRole('combobox', { name: 'Codec' })).toHaveTextContent('pcm16')
	})

	it('selects the first supported codec', () => {
		stageProperties(['flac', 'wav'])

		renderSubject()

		expect(screen.getByRole('combobox', { name: 'Codec' })).toHaveTextContent('flac')
	})

	it('marks an unparsable previous timestamp invalid and describes the field by the hint', async () => {
		renderSubject()

		await userEvent.type(timestampField(), '12x')

		expect(timestampField()).toBeInvalid()
		expect(timestampField()).toHaveAccessibleDescription(
			expect.stringContaining('Enter the previous timestamp as whole nanoseconds.')
		)
	})

	it('holds Start back with the timestamp hint while the previous timestamp is unparsable', async () => {
		renderSubject()

		await userEvent.type(timestampField(), '12x')

		expect(startButton()).toBeDisabled()
		expect(startButton()).not.toHaveAttribute('disabled')
		expect(startButton()).not.toHaveAttribute('aria-busy')
		expect(startButton()).toHaveAccessibleDescription(
			'Enter the previous timestamp as whole nanoseconds.'
		)
	})

	it('shows why the duration is invalid in a hint the field names', async () => {
		renderSubject()

		await userEvent.clear(durationField())

		expect(durationField()).toHaveAccessibleDescription(
			expect.stringContaining('Enter a duration of 0 or more.')
		)
	})

	it('marks a negative duration invalid and holds Start back', async () => {
		renderSubject()

		await userEvent.clear(durationField())
		await userEvent.type(durationField(), '-1')

		expect(durationField()).toBeInvalid()
		expect(startButton()).toBeDisabled()
	})

	it('accepts a duration of 0 and streams until stopped', async () => {
		renderSubject()

		await userEvent.clear(durationField())
		await userEvent.type(durationField(), '0')
		await userEvent.click(startButton())

		expect(durationField()).not.toBeInvalid()
		expect(getAudio.mock.calls[0]?.[1]).toBe(0)
	})

	it('shows no field hint while the fields are valid', () => {
		renderSubject()

		expect(durationField()).not.toHaveAccessibleDescription(
			expect.stringContaining('Enter a duration')
		)

		expect(screen.queryByText('Enter a duration of 0 or more.')).not.toBeInTheDocument()
	})

	it('requests no audio when Start is pressed while held back', async () => {
		renderSubject()
		await userEvent.type(timestampField(), '12x')

		await userEvent.click(startButton())

		expect(getAudio).not.toHaveBeenCalled()
	})

	it('holds Start back once Duration is cleared', async () => {
		renderSubject()

		await userEvent.clear(durationField())

		expect(startButton()).toHaveAccessibleDescription('Enter a duration of 0 or more.')
	})

	it('holds Start back with a reason when the audio input is not connected', () => {
		stubClient(AudioInClient, undefined)

		renderSubject()

		expect(startButton()).toBeDisabled()
		expect(startButton()).toHaveAccessibleDescription('The audio input is not connected.')
	})

	it("shows the last chunk's sequence, size, request ID and timestamps", async () => {
		stubGetAudio(() =>
			(async function* () {
				yield makeChunk(new Uint8Array(512), {
					sequence: 7,
					requestID: 'request-1',
					startTimeNs: 100n,
					endTimeNs: 200n,
				})
			})()
		)

		renderSubject()

		await userEvent.click(startButton())

		const lastChunk = await screen.findByRole('group', { name: 'Last chunk' })
		await expect
			.poll(() => lastChunk.textContent.replaceAll(/\s+/gu, ' ').trim())
			.toBe(
				'Last chunk Sequence 7 Size 512 B Request ID request-1 Start timestamp 100 ns End timestamp 200 ns'
			)
	})

	it('lists every chunk the method returned, oldest first', async () => {
		stubGetAudio(() =>
			(async function* () {
				yield makeChunk(new Uint8Array(512), {
					sequence: 1,
					requestID: 'request-1',
					startTimeNs: 100n,
					endTimeNs: 200n,
				})

				yield makeChunk(new Uint8Array(256), { sequence: 2, startTimeNs: 200n, endTimeNs: 300n })
				yield makeChunk(new Uint8Array(128), { sequence: 3, startTimeNs: 300n, endTimeNs: 400n })
			})()
		)

		renderSubject()

		await userEvent.click(startButton())

		const list = await screen.findByRole('list', { name: 'Returned chunks' })
		await expect.poll(() => within(list).queryAllByRole('listitem').length).toBe(3)
		expect(
			within(list)
				.getAllByRole('listitem')
				.map((item) => item.textContent.trim())
		).toEqual([
			'Sequence 1: 512 B, 100 to 200 ns, request request-1',
			'Sequence 2: 256 B, 200 to 300 ns',
			'Sequence 3: 128 B, 300 to 400 ns',
		])
	})

	it('lists no chunks before the method returns one', () => {
		renderSubject()

		expect(screen.queryByRole('list', { name: 'Returned chunks' })).not.toBeInTheDocument()
	})

	it('says the capture failed when the stream throws', async () => {
		const getAudio = stubGetAudio(() =>
			(async function* () {
				yield await Promise.reject<AudioChunk>(new Error('device unplugged'))
			})()
		)

		renderSubject()

		await userEvent.click(startButton())

		await expect
			.poll(() => screen.getByTestId('status-line').textContent.trim())
			.toBe('Capture failed')
		expect(screen.getByTestId('status-line')).toHaveClass('text-danger-dark')

		getAudio.mockImplementation(() =>
			(async function* () {
				yield await new Promise<AudioChunk>(() => {})
			})()
		)
		await userEvent.click(startButton())

		await expect.poll(() => screen.getByTestId('status-line').textContent.trim()).toBe('Capturing.')
		expect(screen.getByTestId('status-line')).not.toHaveClass('text-danger-dark')
	})

	it('requests the duration and previous timestamp it is given with the default codec', async () => {
		renderSubject()

		await userEvent.type(timestampField(), '99')
		await userEvent.click(startButton())

		expect(getAudio.mock.calls[0]?.slice(0, 3)).toEqual(['pcm16', 3, 99n])
	})

	it('requests the codec that was picked', async () => {
		stageProperties(['pcm16', 'flac'])
		renderSubject()

		await pickCodec('flac')
		await userEvent.click(startButton())

		expect(getAudio.mock.calls[0]?.[0]).toBe('flac')
	})

	it('shows the capture readouts once the stream ends', async () => {
		renderSubject()

		await userEvent.click(startButton())

		await screen.findByRole('link', { name: 'Download' })
		expect({
			captured: readout('Capture', 'Captured'),
			chunks: readout('Capture', 'Chunks'),
			codec: readout('Capture', 'Codec'),
			sampleRate: readout('Capture', 'Sample rate'),
			channels: readout('Capture', 'Channels'),
			endTimestamp: readout('Last chunk', 'End timestamp'),
		}).toEqual({
			captured: '2.0 KB',
			chunks: '2',
			codec: 'pcm16',
			sampleRate: '48000 Hz',
			channels: '2',
			endTimestamp: '222 ns',
		})

		expect(
			within(screen.getByRole('group', { name: 'Last chunk' })).getByRole('button', {
				name: 'Copy end timestamp',
			})
		).toBeInTheDocument()
	})

	it('offers the capture as a download named for the codec', async () => {
		renderSubject()

		await userEvent.click(startButton())

		expect(await screen.findByRole('link', { name: 'Download' })).toHaveAttribute(
			'download',
			'audio-capture.pcm16'
		)
	})

	it('downloads the merged bytes typed for the picked codec', async () => {
		stageProperties(['pcm16', 'wav'])
		stubGetAudio(() =>
			(async function* () {
				yield makeChunk(new Uint8Array([1, 2, 3]))
				yield makeChunk(new Uint8Array([4, 5]))
			})()
		)

		renderSubject()
		await pickCodec('wav')

		await userEvent.click(startButton())

		const link = await screen.findByRole('link', { name: 'Download' })
		expect(link).toHaveAttribute('download', 'audio-capture.wav')
		expect(await readDownload(link)).toEqual({ bytes: [1, 2, 3, 4, 5], type: 'audio/wav' })
	})

	it.each([
		['Duration', durationField, '9', 3],
		['Previous timestamp', timestampField, '5', ''],
	])(
		'holds the %s field back while capturing without disabling it',
		async (_name, field, typed, unchanged) => {
			stubGetAudio((_codec, _duration, _timestamp, _extra, options) =>
				(async function* () {
					yield makeChunk(new Uint8Array(1))
					await holdsUntilAborted(options?.signal)
				})()
			)

			renderSubject()
			await userEvent.click(startButton())
			await screen.findByRole('button', { name: 'Stop' })

			await userEvent.type(field(), typed)

			expect(field()).not.toHaveAttribute('disabled')
			expect(field()).toHaveAttribute('aria-disabled', 'true')
			expect(field()).toHaveAccessibleDescription(
				expect.stringContaining('A capture is already running.')
			)

			expect(field()).toHaveValue(unchanged)
		}
	)

	it('holds Codec back while capturing without disabling it or opening it', async () => {
		stubGetAudio((_codec, _duration, _timestamp, _extra, options) =>
			(async function* () {
				yield makeChunk(new Uint8Array(1))
				await holdsUntilAborted(options?.signal)
			})()
		)

		renderSubject()
		await userEvent.click(startButton())
		await screen.findByRole('button', { name: 'Stop' })
		const codec = screen.getByRole('combobox', { name: 'Codec' })

		await userEvent.click(codec)

		expect(codec).toHaveAttribute('aria-disabled', 'true')
		expect(codec).not.toHaveAttribute('disabled')
		expect(codec).toHaveAccessibleDescription(
			expect.stringContaining('A capture is already running.')
		)

		expect(codec).toHaveAttribute('aria-expanded', 'false')
		expect(screen.queryByRole('option')).not.toBeInTheDocument()
	})

	it('returns to Start capture after Stop aborts the stream', async () => {
		stubGetAudio((_codec, _duration, _timestamp, _extra, options) =>
			(async function* () {
				yield makeChunk(new Uint8Array(1))
				await holdsUntilAborted(options?.signal)
			})()
		)

		renderSubject()

		await userEvent.click(startButton())
		await userEvent.click(await screen.findByRole('button', { name: 'Stop' }))

		expect(await screen.findByRole('button', { name: 'Start capture' })).toBeInTheDocument()
	})

	it('aborts the request signal when Stop is pressed', async () => {
		const aborting = stubGetAudio((_codec, _duration, _timestamp, _extra, options) =>
			(async function* () {
				yield makeChunk(new Uint8Array(1))
				await holdsUntilAborted(options?.signal)
			})()
		)

		renderSubject()

		await userEvent.click(startButton())
		await userEvent.click(await screen.findByRole('button', { name: 'Stop' }))

		await vi.waitFor(() => {
			expect(aborting.mock.calls[0]?.[4]?.signal?.aborted).toBe(true)
		})
	})

	it('keeps the partial capture as a download after Stop', async () => {
		stubGetAudio((_codec, _duration, _timestamp, _extra, options) =>
			(async function* () {
				yield makeChunk(new Uint8Array([7, 8]))
				await holdsUntilAborted(options?.signal)
			})()
		)

		renderSubject()
		await userEvent.click(startButton())
		await screen.findByRole('list', { name: 'Returned chunks' })

		await userEvent.click(await screen.findByRole('button', { name: 'Stop' }))

		const link = await screen.findByRole('link', { name: 'Download' })
		const download = await readDownload(link)
		expect(download.bytes).toEqual([7, 8])
	})

	it('starts the Codec, Duration and Previous timestamp controls at one label column edge', async () => {
		await renderInPane(Subject)

		const controlLefts = [
			screen.getByRole('combobox', { name: 'Codec' }),
			durationField(),
			timestampField(),
		].map((control) => {
			const cell = control.closest('.field-row')?.lastElementChild
			if (!cell)
				throw new Error(`${control.getAttribute('aria-label') ?? 'control'} sits in no field row`)

			return Math.round(cell.getBoundingClientRect().left)
		})

		expect(new Set(controlLefts).size, `control cell left edges: ${controlLefts.join(', ')}`).toBe(
			1
		)
	})

	it('keeps the root and the pane within 320 px after a capture with long chunk details', async () => {
		stubGetAudio(() =>
			(async function* () {
				const audioInfo = new commonApi.AudioInfo({
					codec: 'pcm16',
					sampleRateHz: 48_000,
					numChannels: 2,
				})

				for (let sequence = 1; sequence <= 3; sequence++) {
					yield makeChunk(new Uint8Array(1_048_576), {
						audioInfo,
						sequence,
						requestID: 'request-with-a-long-identifier-0123456789-abcdefghij',
						startTimeNs: 1_700_000_000_000_000_000n,
						endTimeNs: 1_700_000_001_000_000_000n,
					})
				}
			})()
		)

		const { pane, root } = await renderInPane(Subject)

		await userEvent.click(startButton())

		await screen.findByRole('link', { name: 'Download' })
		expect(root.scrollWidth, 'the widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'the pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
