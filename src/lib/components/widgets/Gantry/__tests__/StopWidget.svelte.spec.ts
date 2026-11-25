import { fireEvent, render, screen } from '@testing-library/svelte'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import { mutationCall } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../StopWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-gantry' } },
	})

describe('Gantry Stop widget', () => {
	it('sends stop with no arguments to its gantry when the button is clicked', async () => {
		renderSubject()

		await fireEvent.click(screen.getByRole('button', { name: /^stop$/iu }))

		expect(mutationCall('stop')).toMatchObject({
			args: [],
			name: 'test-gantry',
			partID: 'test-part',
		})
	})

	it("shows the stop error in the section's error indicator", async () => {
		renderSubject()
		await fireEvent.click(screen.getByRole('button', { name: /^stop$/iu }))

		await mutationCall('stop').reject(new Error('gantry refused to stop'))
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'Stop: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/gantry refused to stop/iu)).toBeInTheDocument()
	})
})

describe('Gantry Stop widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
