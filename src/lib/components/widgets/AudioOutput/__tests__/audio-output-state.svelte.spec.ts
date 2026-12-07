import { render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { AudioOutClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import {
	queryRequest,
	stageQuery,
	stubClient,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest'

import GetProperties from '../GetPropertiesWidget.svelte'
import PlayStream from '../PlayStreamWidget.svelte'
import Play from '../PlayWidget.svelte'
import { startButton } from './fixtures/audio-output-locators.ts'
import { chooseFile } from './fixtures/choose-file.ts'

const props = { partID: 'test-part', resourceName: 'test-audio' }

const clipFile = new File([new Uint8Array([1, 2, 3, 4])], 'clip.wav', { type: 'audio/wav' })

let play: Mock<AudioOutClient['play']>

let playStream: Mock<AudioOutClient['playStream']>

function playButtonPair() {
	const [first, second] = screen.getAllByRole('button', { name: 'Play' })
	if (first === undefined || second === undefined)
		throw new Error('Two Play buttons were not drawn')

	return { first, second }
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Audio output widgets sharing one WidgetsProvider', () => {
	beforeEach(() => {
		stageQuery(AudioOutClient, 'getProperties', {
			data: { supportedCodecs: [], sampleRateHz: 0, numChannels: 0 },
		})

		play = vi.fn<AudioOutClient['play']>().mockResolvedValue(undefined)
		playStream = vi.fn<AudioOutClient['playStream']>().mockResolvedValue(undefined)
		stubClient(AudioOutClient, { play, playStream })
		vi.spyOn(navigator.mediaDevices, 'getUserMedia').mockReturnValue(
			new Promise<MediaStream>(() => undefined)
		)
	})

	it('disables Start stream while a Play is in flight', async () => {
		const clip = Promise.withResolvers<undefined>()
		play.mockReturnValue(clip.promise)
		render(InWidgetsProvider, { props: { component: [Play, PlayStream], props } })
		expect(startButton(), 'before Play').not.toBeDisabled()

		await chooseFile(clipFile)
		await userEvent.click(screen.getByRole('button', { name: 'Play' }))

		await waitFor(() => {
			expect(startButton(), 'while Play is in flight').toBeDisabled()
		})

		clip.resolve(undefined)

		await waitFor(() => {
			expect(startButton(), 'once Play settles').not.toBeDisabled()
		})
	})

	it('disables Play while a stream is running, and frees it when the stream stops', async () => {
		const call = Promise.withResolvers<undefined>()
		playStream.mockReturnValue(call.promise)
		render(InWidgetsProvider, { props: { component: [Play, PlayStream], props } })
		await chooseFile(clipFile)
		expect(screen.getByRole('button', { name: 'Play' })).not.toBeDisabled()

		await userEvent.click(startButton())

		await waitFor(() => {
			expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled()
		})

		expect(screen.getByRole('button', { name: 'Stop' })).not.toBeDisabled()

		await userEvent.click(screen.getByRole('button', { name: 'Stop' }))

		await waitFor(() => {
			expect(screen.getByRole('button', { name: 'Play' })).not.toBeDisabled()
		})
	})

	it('shares no group across two audio outputs', async () => {
		const clip = Promise.withResolvers<undefined>()
		play.mockReturnValue(clip.promise)
		render(InWidgetsProvider, { props: { component: [Play, PlayStream], props } })
		render(InWidgetsProvider, {
			props: { component: PlayStream, props: { ...props, resourceName: 'other-audio' } },
		})

		await chooseFile(clipFile)
		await userEvent.click(screen.getByRole('button', { name: 'Play' }))

		await waitFor(() => {
			expect(screen.getAllByRole('button', { name: 'Start stream' })[0]).toBeDisabled()
		})

		expect(screen.getAllByRole('button', { name: 'Start stream' })[1]).not.toBeDisabled()
	})

	it('keeps GetProperties live while a clip plays', async () => {
		play.mockReturnValue(new Promise<undefined>(() => undefined))
		render(InWidgetsProvider, { props: { component: [Play, GetProperties], props } })
		await chooseFile(clipFile)
		await userEvent.click(screen.getByRole('button', { name: 'Play' }))
		await waitFor(() => {
			expect(screen.getByRole('button', { name: 'Play' }), 'a clip is in flight').toBeDisabled()
		})

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesBefore = queryRequest('getProperties').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		await waitFor(() => {
			expect(queryRequest('getProperties').fetches, 'Refresh fetched once more').toBe(
				fetchesBefore + 1
			)
		})
	})

	it('lets only one of two Play calls run', async () => {
		play.mockReturnValue(new Promise<undefined>(() => undefined))
		render(InWidgetsProvider, { props: { component: [Play, Play], props } })
		await chooseFile(clipFile, 0)
		await chooseFile(clipFile, 1)
		const { first, second } = playButtonPair()

		await userEvent.click(first)
		await waitFor(() => {
			expect(second, 'the other Play while the first is in flight').toBeDisabled()
		})

		await userEvent.click(second)

		expect(play, 'Play calls').toHaveBeenCalledTimes(1)
	})
})
