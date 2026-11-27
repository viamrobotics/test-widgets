import { render, screen } from '@testing-library/svelte'
import { AudioInClient } from '@viamrobotics/sdk'
import { queryRequest } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../GetPropertiesWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(Subject, { props: { partID: 'test-part', resourceName: 'test-audio' } })

describe('Audio input GetProperties widget', () => {
	it('reads the properties of the audio input it is given', () => {
		renderSubject()

		expect(queryRequest('getProperties').clientClass).toBe(AudioInClient)
	})

	it('links the GetProperties heading to the audio input docs', () => {
		renderSubject()

		expect(screen.getByRole('link', { name: 'GetProperties' })).toHaveAttribute(
			'href',
			'https://docs.viam.com/reference/apis/components/audio-in/#getproperties'
		)
	})
})
