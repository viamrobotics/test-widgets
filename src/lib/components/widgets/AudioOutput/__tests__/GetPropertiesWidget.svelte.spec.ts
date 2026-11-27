import { render, screen } from '@testing-library/svelte'
import { AudioOutClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetPropertiesWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const PROPS = { partID: 'test-part', resourceName: 'test-audio' }

describe('Audio output GetProperties widget', () => {
	beforeEach(() => {
		stageQuery(AudioOutClient, 'getProperties', {
			data: { supportedCodecs: ['opus', 'flac'], sampleRateHz: 44_100, numChannels: 7 },
		})
	})

	it('reads the properties of the audio output it is given', () => {
		render(Subject, { props: PROPS })

		expect(queryRequest('getProperties').clientClass).toBe(AudioOutClient)
	})

	it('links its heading to the audio output docs', () => {
		render(Subject, { props: PROPS })

		expect(screen.getByRole('link', { name: 'GetProperties' })).toHaveAttribute(
			'href',
			'https://docs.viam.com/reference/apis/components/audio-out/#getproperties'
		)
	})
})
