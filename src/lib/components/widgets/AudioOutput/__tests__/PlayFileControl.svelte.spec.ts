import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { AudioOutClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	stageQuery,
	stubClient,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest'

import Subject from '../PlayFileControl.svelte'
import Play from '../PlayWidget.svelte'
import { chooseFile } from './__fixtures__/choose-file.ts'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const PROPS = { partID: 'test-part', resourceName: 'test-audio-out' }
const DEVICE_SAMPLE_RATE_HZ = 16_000
const WAV_BYTES = new Uint8Array([1, 2, 3, 4])

let play: Mock<AudioOutClient['play']>
let user: ReturnType<typeof userEvent.setup>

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

const renderSubject = () =>
	render(InWidgetsProvider, { props: { component: Subject, props: PROPS } })

const renderWithPlay = () =>
	render(InWidgetsProvider, { props: { component: [Subject, Play], props: PROPS } })

const playButton = () => screen.getByRole('button', { name: 'Play' })

const wavFile = () => new File([WAV_BYTES], 'greeting.wav', { type: 'audio/wav' })
const textFile = () => new File([WAV_BYTES], 'notes.txt', { type: 'text/plain' })

const playButtonPair = () => {
	const [fileButton, playWidgetButton] = screen.getAllByRole('button', { name: 'Play' })
	if (fileButton === undefined || playWidgetButton === undefined) {
		throw new Error('Two Play buttons were not drawn')
	}
	return { fileButton, playWidgetButton }
}

const sentClip = () => {
	const [call] = play.mock.calls
	if (call === undefined) throw new Error('Play was not called')
	const [audioData, info] = call
	return { audioData, info }
}

const expectHeldBack = (button: HTMLElement, reason: string) => {
	expect(button, 'the held-back button').toBeDisabled()
	expect(button, 'a native disabled attribute').not.toHaveAttribute('disabled')
	expect(button, 'a busy mark').not.toHaveAttribute('aria-busy')
	expect(button, 'the reason').toHaveAccessibleDescription(reason)
}

describe('PlayFile', () => {
	it('plays a chosen file through Play with its codec and GetProperties’ format', async () => {
		renderSubject()
		await chooseFile(wavFile())

		await user.click(playButton())

		await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(1))
		const { audioData, info } = sentClip()
		expect([...audioData]).toEqual([...WAV_BYTES])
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

	it("shows an unsupported file's message under the file field, which names it", async () => {
		renderSubject()

		await chooseFile(textFile())

		expect(screen.getByLabelText('Audio file')).toHaveAccessibleDescription(
			'Unsupported audio format'
		)
		expect(screen.getByText('Unsupported audio format')).toBeVisible()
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
	})

	it("shows a failed Play in the section's error indicator under the Play a file heading", async () => {
		play.mockRejectedValue(new Error('no sink'))
		renderSubject()
		await chooseFile(wavFile())

		await user.click(playButton())

		expect(
			await screen.findByRole('button', { name: 'Play a file: 1 error, copy to clipboard' })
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
})
