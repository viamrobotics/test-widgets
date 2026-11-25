import { fireEvent, render, screen } from '@testing-library/svelte'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../StopWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

describe('Base Stop widget', () => {
	it('sends stop with no arguments to the base when Stop is pressed', async () => {
		render(Subject, { props: { partID: 'test-part', resourceName: 'test-base' } })

		await fireEvent.click(screen.getByRole('button', { name: 'Stop' }))

		expect(mutationCall('stop')).toMatchObject({
			args: [],
			name: 'test-base',
			partID: 'test-part',
		})
	})

	it('sends a second stop while the first is still pending', async () => {
		render(Subject, { props: { partID: 'test-part', resourceName: 'test-base' } })
		await fireEvent.click(screen.getByRole('button', { name: 'Stop' }))

		await fireEvent.click(screen.getByRole('button', { name: 'Stop' }))

		expect(mutationCalls().map(({ method }) => method)).toEqual(['stop', 'stop'])
	})
})

describe('Base Stop widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
