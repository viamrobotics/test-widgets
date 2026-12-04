import type { AudioOutClient, AudioProperties } from '@viamrobotics/sdk'
import type { ResourceClientContext } from '@viamrobotics/svelte-sdk'
import type { ComponentProps } from 'svelte'

import { fireEvent, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { AudioInClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { ResourceTriplets } from '#lib/resource-triplet.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../AudioProperties.svelte'
import { renderInPane } from './__fixtures__/render-in-pane'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

type Extra = Pick<ComponentProps<typeof Subject>, 'client' | 'api'>

const SIX_CODECS = ['pcm16', 'pcm32', 'opus', 'flac', 'mp3', 'aac']

const inputClient: ResourceClientContext<AudioInClient> = {
	current: undefined,
	partID: 'test-part',
	name: 'test-audio',
}
const outputClient: ResourceClientContext<AudioOutClient> = {
	current: undefined,
	partID: 'test-part',
	name: 'test-audio',
}

const stageProperties = (properties: AudioProperties) => {
	stageQuery(AudioInClient, 'getProperties', { data: properties })
}

const renderSubject = (api: Extra['api'] = ResourceTriplets.AudioInput) =>
	renderInPane<Extra>(Subject, {
		props: {
			client: api === ResourceTriplets.AudioInput ? inputClient : outputClient,
			api,
		},
		resourceName: 'test-audio',
	})

describe('AudioProperties', () => {
	beforeEach(() => {
		localStorage.clear()
		stageProperties({ supportedCodecs: ['opus'], sampleRateHz: 44_100, numChannels: 2 })
	})

	it('lists the supported codecs in one readout, joined by commas', async () => {
		stageProperties({ supportedCodecs: ['opus', 'flac'], sampleRateHz: 44_100, numChannels: 7 })

		await renderSubject()

		expect(screen.getByRole('group', { name: 'Supported codecs' }).textContent.trim()).toBe(
			'opus, flac'
		)
	})

	it('renders the sample rate in hertz', async () => {
		stageProperties({ supportedCodecs: ['opus'], sampleRateHz: 44_100, numChannels: 7 })

		await renderSubject()

		expect(screen.getByText('44100')).toBeInTheDocument()
		expect(screen.getByText('Hz')).toBeInTheDocument()
	})

	it('renders the channel count', async () => {
		stageProperties({ supportedCodecs: ['opus'], sampleRateHz: 44_100, numChannels: 7 })

		await renderSubject()

		expect(screen.getByRole('group', { name: 'Channels' }).textContent.trim()).toBe('7')
	})

	it('reads - for no codecs', async () => {
		stageProperties({ supportedCodecs: [], sampleRateHz: 44_100, numChannels: 7 })

		await renderSubject()

		expect(screen.getByRole('group', { name: 'Supported codecs' }).textContent.trim()).toBe('-')
	})

	it.each(['Supported codecs', 'Sample rate', 'Channels'])(
		'reads - for %s when the properties could not be read',
		async (label) => {
			stageQuery(AudioInClient, 'getProperties', { error: new Error('properties unavailable') })

			await renderSubject()

			expect(screen.getByRole('group', { name: label }).textContent.trim()).toBe('-')
		}
	)

	it('cuts six codecs short inside a 320 px pane instead of overflowing it', async () => {
		stageProperties({ supportedCodecs: SIX_CODECS, sampleRateHz: 44_100, numChannels: 2 })

		const { pane, root } = await renderSubject()

		const codecs = screen.getByRole('group', { name: 'Supported codecs' })
		expect(codecs.textContent.trim()).toBe(SIX_CODECS.join(', '))
		expect(codecs.scrollWidth, 'the readout is cut short').toBeGreaterThan(codecs.clientWidth)
		expect(root.scrollWidth, 'the widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'the pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it('polls getProperties every second until Pause is pressed', async () => {
		await renderSubject()

		expect(queryRequest('getProperties').options).toEqual({ refetchInterval: 1000 })
		expect(screen.getByText('Updates')).toBeInTheDocument()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getProperties').options).toEqual({ refetchInterval: false })
		expect(screen.getByText('Paused')).toBeInTheDocument()
	})

	it('refetches getProperties when Refresh is pressed while paused', async () => {
		await renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesBefore = queryRequest('getProperties').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getProperties').fetches).toBe(fetchesBefore + 1)
	})

	it.each([
		['audio input', ResourceTriplets.AudioInput, ResourceTriplets.AudioOutput],
		['audio output', ResourceTriplets.AudioOutput, ResourceTriplets.AudioInput],
	])(
		'stays paused for the %s after a remount while the other API stays live',
		async (_name, api, otherApi) => {
			const first = await renderSubject(api)
			await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
			first.unmount()

			const remounted = await renderSubject(api)

			expect(screen.getByRole('button', { name: 'Resume' })).toBeInTheDocument()
			expect(queryRequest('getProperties').options.refetchInterval).toBe(false)

			remounted.unmount()
			await renderSubject(otherApi)

			expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()
			expect(queryRequest('getProperties').options.refetchInterval).toBe(1000)
		}
	)

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(AudioInClient, 'getProperties', { error: new Error('properties unavailable') })

		await renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetProperties: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/properties unavailable/iu)).toBeInTheDocument()
	})
})
