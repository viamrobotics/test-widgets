import type { AudioOutClient, AudioProperties } from '@viamrobotics/sdk'
import type { ResourceClientContext } from '@viamrobotics/svelte-sdk'
import type { ComponentProps } from 'svelte'

import { fireEvent, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { AudioInClient } from '@viamrobotics/sdk'
import {
	holdRefetches,
	queryRequest,
	refetchCall,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { ResourceTriplets } from '#lib/resource-triplet.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../AudioProperties.svelte'
import { renderInPane } from './fixtures/render-in-pane'

const sixCodecs = ['pcm16', 'pcm32', 'opus', 'flac', 'mp3', 'aac']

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

type Extra = Pick<ComponentProps<typeof Subject>, 'client' | 'api'>

function stageProperties(properties: AudioProperties) {
	stageQuery(AudioInClient, 'getProperties', { data: properties })
}

function renderSubject(api: Extra['api'] = ResourceTriplets.AudioInput) {
	return renderInPane<Extra>(Subject, {
		props: {
			client: api === ResourceTriplets.AudioInput ? inputClient : outputClient,
			api,
		},
		resourceName: 'test-audio',
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('AudioProperties', () => {
	beforeEach(() => {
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
		stageProperties({ supportedCodecs: sixCodecs, sampleRateHz: 44_100, numChannels: 2 })

		const { pane, root } = await renderSubject()

		const codecs = screen.getByRole('group', { name: 'Supported codecs' })
		expect(codecs.textContent.trim()).toBe(sixCodecs.join(', '))
		expect(codecs.scrollWidth, 'the readout is cut short').toBeGreaterThan(codecs.clientWidth)
		expect(root.scrollWidth, 'the widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'the pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it('reads getProperties once, without polling', async () => {
		await renderSubject()

		expect(queryRequest('getProperties').options.refetchInterval).toBe(false)
	})

	it('reads getProperties again on Refresh', async () => {
		await renderSubject()
		const fetchesBefore = queryRequest('getProperties').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh properties' }))

		expect(queryRequest('getProperties').fetches).toBe(fetchesBefore + 1)
	})

	it('shows a failed Refresh in the error indicator and keeps the last properties', async () => {
		holdRefetches('getProperties')
		await renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Refresh properties' }))

		await refetchCall('getProperties').reject(new Error('properties unavailable'))

		expect(
			screen.getByRole('button', { name: 'GetProperties: 1 error, copy to clipboard' })
		).toBeInTheDocument()
		expect(screen.getByRole('group', { name: 'Channels' }).textContent.trim()).toBe('2')
	})

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(AudioInClient, 'getProperties', { error: new Error('properties unavailable') })

		await renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetProperties: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/properties unavailable/iu)).toBeInTheDocument()
	})
})
