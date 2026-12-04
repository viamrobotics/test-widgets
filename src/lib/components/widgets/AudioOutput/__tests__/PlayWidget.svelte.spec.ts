import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { AudioOutClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import { renderInPane } from '#lib/components/__tests__/__fixtures__/render-in-pane.js'
import {
	stageQuery,
	stubClient,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest'

import Subject from '../PlayWidget.svelte'
import { chooseFile } from './__fixtures__/choose-file.ts'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const BYTES = new Uint8Array([1, 2, 3, 4])
const COUNT_HINT = 'Enter a whole number of at least 1.'

let play: Mock<AudioOutClient['play']>

const renderSubject = () =>
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-audio' } },
	})

const wavFile = () => new File([BYTES], 'clip.wav', { type: 'audio/wav' })
const textFile = () => new File([BYTES], 'notes.txt', { type: 'text/plain' })

const playButton = () => screen.getByRole('button', { name: 'Play' })
const sampleRateField = () => screen.getByRole('spinbutton', { name: /Sample rate/u })
const channelsField = () => screen.getByRole('spinbutton', { name: /Channels/u })

const expectHeldBack = (button: HTMLElement, reason: string) => {
	expect(button, 'the held-back button').toBeDisabled()
	expect(button, 'a native disabled attribute').not.toHaveAttribute('disabled')
	expect(button, 'a busy mark').not.toHaveAttribute('aria-busy')
	expect(button, 'the reason').toHaveAccessibleDescription(reason)
}

describe('Audio output Play widget', () => {
	beforeEach(() => {
		stageQuery(AudioOutClient, 'getProperties', {
			data: { supportedCodecs: [], sampleRateHz: 0, numChannels: 0 },
		})
		play = vi.fn<AudioOutClient['play']>().mockResolvedValue(undefined)
		stubClient(AudioOutClient, { play })
	})

	it('holds Play back until a file is chosen', () => {
		renderSubject()

		expectHeldBack(playButton(), 'Choose an audio file first.')
	})

	it('drops a press of Play while it is held back', async () => {
		renderSubject()

		await userEvent.click(playButton())

		expect(play).not.toHaveBeenCalled()
	})

	it('defaults the sample rate and channels to GetProperties', () => {
		stageQuery(AudioOutClient, 'getProperties', {
			data: { supportedCodecs: ['pcm16'], sampleRateHz: 44_100, numChannels: 2 },
		})

		renderSubject()

		expect(sampleRateField()).toHaveValue(44_100)
		expect(channelsField()).toHaveValue(2)
	})

	it('falls back to 48000 Hz and 1 channel when the device reports 0 for both', () => {
		stageQuery(AudioOutClient, 'getProperties', {
			data: { supportedCodecs: ['pcm16'], sampleRateHz: 0, numChannels: 0 },
		})

		renderSubject()

		expect(sampleRateField()).toHaveValue(48_000)
		expect(channelsField()).toHaveValue(1)
	})

	it('sets the codec from the picked file', async () => {
		renderSubject()

		await chooseFile(wavFile())

		expect(screen.getByRole('combobox', { name: 'Codec' })).toHaveTextContent('wav')
		expect(playButton()).not.toBeDisabled()
	})

	it('marks an unsupported file invalid and says why on the file field', async () => {
		renderSubject()

		await chooseFile(textFile())

		expect(screen.getByLabelText('Audio file')).toBeInvalid()
		expect(screen.getByLabelText('Audio file')).toHaveAccessibleDescription(
			'Unsupported audio format'
		)
	})

	it('shows the unsupported file hint', async () => {
		renderSubject()

		await chooseFile(textFile())

		expect(screen.getByText('Unsupported audio format')).toBeVisible()
	})

	it('holds Play back for an unsupported file', async () => {
		renderSubject()

		await chooseFile(textFile())

		expectHeldBack(playButton(), 'Choose a file in a supported audio format.')
	})

	it('holds Play back again once Clear audio file clears the file', async () => {
		renderSubject()
		await chooseFile(wavFile())
		expect(playButton(), 'with a file chosen').not.toBeDisabled()

		await userEvent.click(screen.getByRole('button', { name: 'Clear audio file' }))

		expectHeldBack(playButton(), 'Choose an audio file first.')
	})

	describe.each(['-', '1e'])('with a lone %s in Channels', (typed) => {
		beforeEach(async () => {
			renderSubject()
			await chooseFile(wavFile())
			await userEvent.clear(channelsField())
			await userEvent.type(channelsField(), typed)
		})

		it('holds Play back while the entry is partial', () => {
			expectHeldBack(playButton(), 'Enter the channels as a whole number of at least 1.')
			expect(channelsField(), 'before blur').not.toBeInvalid()
			expect(screen.queryByText(COUNT_HINT), 'the hint before blur').not.toBeInTheDocument()
		})

		it('shows the error after blur', async () => {
			await userEvent.tab()

			expect(channelsField(), 'after blur').toBeInvalid()
			expect(channelsField()).toHaveAccessibleDescription(expect.stringContaining(COUNT_HINT))
			expect(screen.getByText(COUNT_HINT), 'the hint after blur').toBeVisible()
		})
	})

	it('shows the Sample rate error after blur and hides it again on focus', async () => {
		renderSubject()
		await userEvent.clear(sampleRateField())
		await userEvent.tab()

		expect(sampleRateField()).toBeInvalid()
		expect(sampleRateField()).toHaveAccessibleDescription(expect.stringContaining(COUNT_HINT))

		await userEvent.click(sampleRateField())

		expect(sampleRateField()).not.toBeInvalid()
	})

	it('sends the file bytes with the chosen codec, sample rate, and channels', async () => {
		renderSubject()

		await chooseFile(wavFile())
		await userEvent.clear(sampleRateField())
		await userEvent.type(sampleRateField(), '22050')
		await userEvent.click(playButton())

		await waitFor(() => {
			expect(play).toHaveBeenCalledTimes(1)
		})
		const [call] = play.mock.calls
		expect(call?.[0]).toEqual(BYTES)
		expect(call?.[1]).toMatchObject({ codec: 'wav', sampleRateHz: 22_050, numChannels: 1 })
	})

	it('sends a codec chosen by hand in place of the file’s', async () => {
		stageQuery(AudioOutClient, 'getProperties', {
			data: { supportedCodecs: ['pcm16', 'wav', 'flac'], sampleRateHz: 48_000, numChannels: 1 },
		})
		renderSubject()
		await chooseFile(wavFile())

		await userEvent.click(screen.getByRole('combobox', { name: 'Codec' }))
		await userEvent.click(screen.getByRole('option', { name: 'flac' }))
		await userEvent.click(playButton())

		await waitFor(() => {
			expect(play).toHaveBeenCalledTimes(1)
		})
		expect(play.mock.calls[0]?.[1]).toMatchObject({ codec: 'flac' })
	})

	it('says Play failed when the device rejects the audio', async () => {
		play.mockRejectedValue(new Error('speaker unplugged'))
		renderSubject()
		await chooseFile(wavFile())

		await userEvent.click(playButton())

		await waitFor(() => {
			expect(screen.getByTestId('status-line').textContent.trim()).toBe('Play failed')
		})
	})

	it('says Play failed when the file read rejects, and sends nothing', async () => {
		const file = wavFile()
		vi.spyOn(file, 'arrayBuffer').mockRejectedValue(new Error('unreadable'))
		renderSubject()
		await chooseFile(file)

		await userEvent.click(playButton())

		await waitFor(() => {
			expect(screen.getByTestId('status-line').textContent.trim()).toBe('Play failed')
		})
		expect(play).not.toHaveBeenCalled()
	})

	it('holds Play back once Sample rate is cleared', async () => {
		renderSubject()
		await chooseFile(wavFile())

		await userEvent.clear(sampleRateField())

		expect(playButton()).toHaveAccessibleDescription(
			'Enter the sample rate as a whole number of at least 1.'
		)
	})

	it('reads Playing. and holds Play back while playing', async () => {
		play.mockReturnValue(new Promise<undefined>(() => undefined))
		renderSubject()
		await chooseFile(wavFile())

		await userEvent.click(playButton())

		await waitFor(() => {
			expect(screen.getByTestId('status-line').textContent.trim()).toBe('Playing.')
		})
		expect(playButton()).toBeDisabled()
	})

	it('clears Playing. and frees Play once the clip finishes', async () => {
		const clip = Promise.withResolvers<undefined>()
		play.mockReturnValue(clip.promise)
		renderSubject()
		await chooseFile(wavFile())
		await userEvent.click(playButton())
		await waitFor(() => {
			expect(screen.getByTestId('status-line').textContent.trim()).toBe('Playing.')
		})

		clip.resolve(undefined)

		await waitFor(() => {
			expect(playButton()).not.toBeDisabled()
		})
		expect(screen.getByTestId('status-line').textContent.trim()).toBe('')
	})

	it('reports a failed Play to the indicator only', async () => {
		play.mockRejectedValue(new Error('speaker unavailable'))
		renderSubject()

		await chooseFile(wavFile())
		await userEvent.click(playButton())

		const indicator = await screen.findByRole('button', {
			name: 'Play: 1 error, copy to clipboard',
		})
		await fireEvent.focusIn(indicator)
		expect(screen.getByText(/speaker unavailable/iu)).toBeInTheDocument()
		expect(screen.getAllByText(/speaker unavailable/iu)).toHaveLength(1)
	})

	it('keeps the root within the pane with every error shown', async () => {
		const { root } = await renderInPane(Subject)
		await chooseFile(
			new File([BYTES], 'a-very-long-recording-name-that-keeps-going-and-going-and-going.txt')
		)
		await userEvent.clear(sampleRateField())
		await userEvent.tab()
		await userEvent.clear(channelsField())
		await userEvent.tab()

		await waitFor(() => {
			expect(screen.getAllByText(COUNT_HINT), 'a hint for each count field').toHaveLength(2)
		})
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
	})
})
