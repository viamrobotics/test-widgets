import type { Snippet } from 'svelte'

import { fireEvent, render, screen } from '@testing-library/svelte'
import { GantryClient } from '@viamrobotics/sdk'
import { mutationCall } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { ResourceTriplets } from '#lib/resource-triplet.js'
import { createRawSnippet } from 'svelte'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../Stop.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = (children?: Snippet) =>
	render(Subject, {
		props: {
			client: GantryClient,
			partID: 'test-part',
			resourceName: 'test-gantry',
			api: ResourceTriplets.Gantry,
			children,
		},
	})

describe('Stop', () => {
	it('sends stop with no arguments to its resource when Stop is pressed', async () => {
		renderSubject()

		await fireEvent.click(screen.getByRole('button', { name: 'Stop' }))

		expect(mutationCall('stop')).toMatchObject({
			args: [],
			name: 'test-gantry',
			partID: 'test-part',
		})
	})

	it('names the failed stop in the Stop error indicator', async () => {
		renderSubject()
		await fireEvent.click(screen.getByRole('button', { name: 'Stop' }))

		await mutationCall('stop').reject(new Error('gantry refused to stop'))

		expect(screen.getByRole('button', { name: /^Stop: / })).toHaveAccessibleName(
			'Stop: 1 error, copy to clipboard'
		)
	})

	it('draws its children inside the Stop section', () => {
		renderSubject(createRawSnippet(() => ({ render: () => '<p>Motor power</p>' })))

		expect(screen.getByRole('button', { name: 'Stop' }).closest('section')).toContainElement(
			screen.getByText('Motor power')
		)
	})
})
