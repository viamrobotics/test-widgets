import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { AudioOutClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { expectHeldBack } from '#lib/components/__tests__/fixtures/expect-held-back.js'
import { isWholeOnRowOf } from '#lib/components/__tests__/fixtures/is-whole-on-row-of.js'
import { renderInPane } from '#lib/components/__tests__/fixtures/render-in-pane.js'
import {
	stageQuery,
	stubClient,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest'

import Subject from '../PlayFileControl.svelte'
import Play from '../PlayWidget.svelte'
import { playButton } from './fixtures/audio-output-locators.ts'
import { chooseFile } from './fixtures/choose-file.ts'

const props = { partID: 'test-part', resourceName: 'test-audio-out' }

const DEVICE_SAMPLE_RATE_HZ = 16_000

const wavBytes = new Uint8Array([1, 2, 3, 4])

let play: Mock<AudioOutClient['play']>

let user: ReturnType<typeof userEvent.setup>

function renderSubject() {
	render(InWidgetsProvider, { props: { component: Subject, props } })
}

function renderWithPlay() {
	render(InWidgetsProvider, { props: { component: [Subject, Play], props } })
}

function wavFile() {
	return new File([wavBytes], 'greeting.wav', { type: 'audio/wav' })
}

function textFile() {
	return new File([wavBytes], 'notes.txt', { type: 'text/plain' })
}

function playButtonPair() {
	const [fileButton, playWidgetButton] = screen.getAllByRole('button', { name: 'Play' })
	if (fileButton === undefined || playWidgetButton === undefined) {
		throw new Error('Two Play buttons were not drawn')
	}

	return { fileButton, playWidgetButton }
}

function sentClip() {
	const [call] = play.mock.calls
	if (call === undefined) throw new Error('Play was not called')
	const [audioData, info] = call
	return { audioData, info }
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

beforeEach(() => {
	stageQuery(AudioOutClient, 'getProperties', {
		data: {
			supportedCodecs: ['pcm16', 'wav'],
			sampleRateHz: DEVICE_SAMPLE_RATE_HZ,
			numChannels: 2,
		},
	})

	play = vi.fn<AudioOutClient['play']>().mockResolvedValue(undefined)
	stubClient(AudioOutClient, { play })
	user = userEvent.setup()
})

describe('PlayFile', () => {
	it('plays a chosen file through Play with its codec and GetProperties’ format', async () => {
		renderSubject()
		await chooseFile(wavFile())

		await user.click(playButton())

		await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(1))
		const { audioData, info } = sentClip()
		expect([...audioData]).toEqual([...wavBytes])
		expect(info).toEqual(
			expect.objectContaining({
				codec: 'wav',
				sampleRateHz: DEVICE_SAMPLE_RATE_HZ,
				numChannels: 2,
			})
		)
	})

	it('plays at 48000 Hz and 1 channel when the device reports 0 for both', async () => {
		stageQuery(AudioOutClient, 'getProperties', {
			data: { supportedCodecs: ['pcm16', 'wav'], sampleRateHz: 0, numChannels: 0 },
		})

		renderSubject()
		await chooseFile(wavFile())

		await user.click(playButton())

		await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(1))
		expect(sentClip().info).toEqual(
			expect.objectContaining({ codec: 'wav', sampleRateHz: 48_000, numChannels: 1 })
		)
	})

	it('offers the files the device codecs name', () => {
		renderSubject()

		expect(screen.getByLabelText('Audio file')).toHaveAttribute(
			'accept',
			'.pcm16,.wav,audio/wav,audio/x-wav'
		)
	})

	it('holds Play back with no file', () => {
		renderSubject()

		expectHeldBack(playButton(), 'Choose an audio file first.')
	})

	it('marks an unsupported file invalid', async () => {
		renderSubject()

		await chooseFile(textFile())

		expect(screen.getByLabelText('Audio file')).toBeInvalid()
	})

	it('holds Play back for an unsupported file', async () => {
		renderSubject()

		await chooseFile(textFile())

		expectHeldBack(playButton(), 'Choose a file in a supported audio format.')
	})

	it("describes the file field with an unsupported file's message", async () => {
		renderSubject()

		await chooseFile(textFile())

		expect(screen.getByLabelText('Audio file')).toHaveAccessibleDescription(
			'Unsupported audio format'
		)
	})

	it('draws no unsupported format message for a supported file', async () => {
		renderSubject()

		await chooseFile(wavFile())

		expect(screen.queryByText('Unsupported audio format')).not.toBeInTheDocument()
	})

	it('holds Play back again once Clear audio file clears the file', async () => {
		renderSubject()
		await chooseFile(wavFile())
		expect(playButton(), 'with a file chosen').not.toBeDisabled()

		await user.click(screen.getByRole('button', { name: 'Clear audio file' }))

		expectHeldBack(playButton(), 'Choose an audio file first.')
	})

	it('writes Play failed to the status line when Play rejects', async () => {
		play.mockRejectedValue(new Error('no sink'))
		renderSubject()
		await chooseFile(wavFile())

		await user.click(playButton())

		await vi.waitFor(() =>
			expect(screen.getByTestId('status-line')).toHaveTextContent('Play failed')
		)
		expect(screen.getByTestId('status-line')).toHaveClass('text-danger-dark')

		play.mockReturnValue(new Promise(() => {}))
		await user.click(playButton())

		await vi.waitFor(() => expect(screen.getByTestId('status-line')).toHaveTextContent('Playing.'))
		expect(screen.getByTestId('status-line')).not.toHaveClass('text-danger-dark')
	})

	it("shows a failed Play in the section's error indicator under the Play a file heading", async () => {
		play.mockRejectedValue(new Error('no sink'))
		renderSubject()
		await chooseFile(wavFile())

		await user.click(playButton())

		expect(
			await screen.findByRole('button', { name: 'Play a file: 1 error, show details' })
		).toBeInTheDocument()
	})

	it('writes Play failed to the status line when the file read rejects', async () => {
		const file = wavFile()
		vi.spyOn(file, 'arrayBuffer').mockRejectedValue(new Error('unreadable'))
		renderSubject()
		await chooseFile(file)

		await user.click(playButton())

		await vi.waitFor(() =>
			expect(screen.getByTestId('status-line')).toHaveTextContent('Play failed')
		)

		expect(play).not.toHaveBeenCalled()
	})

	it('clears a read failure on the next press', async () => {
		const file = wavFile()
		vi.spyOn(file, 'arrayBuffer').mockRejectedValueOnce(new Error('unreadable'))
		renderSubject()
		await chooseFile(file)
		await user.click(playButton())
		await vi.waitFor(() =>
			expect(screen.getByTestId('status-line')).toHaveTextContent('Play failed')
		)

		await user.click(playButton())

		await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(1))
		await vi.waitFor(() => expect(screen.getByTestId('status-line').textContent.trim()).toBe(''))
	})

	it('ignores a press of Play while a file plays', async () => {
		play.mockReturnValue(new Promise(() => undefined))
		renderSubject()
		await chooseFile(wavFile())
		await user.click(playButton())
		await vi.waitFor(() => expect(screen.getByTestId('status-line')).toHaveTextContent('Playing.'))

		await user.click(playButton())

		expect(play).toHaveBeenCalledTimes(1)
	})

	it('shares the playback group with Play, so a clip in flight there disables PlayFile', async () => {
		play.mockReturnValue(new Promise(() => undefined))
		renderWithPlay()
		await chooseFile(wavFile(), 0)
		await chooseFile(wavFile(), 1)
		const { fileButton, playWidgetButton } = playButtonPair()

		await user.click(playWidgetButton)

		await vi.waitFor(() => expect(fileButton).toBeDisabled())
		await user.click(fileButton)
		expect(play).toHaveBeenCalledTimes(1)
	})

	it('shares the playback group with Play, so a file in flight disables Play', async () => {
		play.mockReturnValue(new Promise(() => undefined))
		renderWithPlay()
		await chooseFile(wavFile(), 0)
		await chooseFile(wavFile(), 1)
		const { fileButton, playWidgetButton } = playButtonPair()

		await user.click(fileButton)

		await vi.waitFor(() => expect(playWidgetButton).toBeDisabled())
	})

	it('shows a failure whole on the row of its button', async () => {
		play.mockRejectedValue(new Error('no sink'))
		await renderInPane(Subject)
		await chooseFile(wavFile())
		await user.click(playButton())
		await expect
			.poll(() => screen.getByTestId('status-line').textContent.trim())
			.toBe('Play failed')

		expect(isWholeOnRowOf(screen.getByTestId('status-line'), playButton())).toBe(true)
	})
})
