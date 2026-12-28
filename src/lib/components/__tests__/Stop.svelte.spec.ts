import '../../../app.css'

import type { Snippet } from 'svelte'

import { fireEvent, render, screen } from '@testing-library/svelte'
import { GantryClient } from '@viamrobotics/sdk'
import { mutationCall } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { ResourceTriplets } from '#lib/resource-triplet.js'
import { createRawSnippet } from 'svelte'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import Subject from '../Stop.svelte'

function renderSubject(children?: Snippet) {
	render(Subject, {
		props: {
			client: GantryClient,
			partID: 'test-part',
			resourceName: 'test-gantry',
			api: ResourceTriplets.Gantry,
			children,
		},
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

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

	it('draws Stop at the compact button size, in the button font', async () => {
		renderSubject()
		const reference = document.createElement('button')
		reference.className = 'button button-compact'
		reference.textContent = 'Reference'
		document.body.append(reference)
		onTestFinished(() => reference.remove())
		await document.fonts.ready

		const stop = screen.getByRole('button', { name: 'Stop' })

		expect(stop.getBoundingClientRect().height).toBe(reference.getBoundingClientRect().height)
		expect(getComputedStyle(stop).fontFamily).toBe(getComputedStyle(reference).fontFamily)
	})

	it('names the failed stop in the Stop error indicator', async () => {
		renderSubject()
		await fireEvent.click(screen.getByRole('button', { name: 'Stop' }))

		await mutationCall('stop').reject(new Error('gantry refused to stop'))

		expect(screen.getByRole('button', { name: /^Stop: / })).toHaveAccessibleName(
			'Stop: 1 error, show details'
		)
	})

	it('draws its children inside the Stop section', () => {
		renderSubject(createRawSnippet(() => ({ render: () => '<p>Motor power</p>' })))

		expect(screen.getByRole('button', { name: 'Stop' }).closest('section')).toContainElement(
			screen.getByText('Motor power')
		)
	})
})
