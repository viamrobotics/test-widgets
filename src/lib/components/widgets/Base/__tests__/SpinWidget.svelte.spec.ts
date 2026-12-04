import { fireEvent, render, screen } from '@testing-library/svelte'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import { mutationCall } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../SpinWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-base' } },
	})

describe('Base Spin widget', () => {
	it('sends spin with the default values when Execute is clicked', async () => {
		renderSubject()

		await fireEvent.click(screen.getByRole('button', { name: /execute/iu }))

		expect(mutationCall('spin')).toMatchObject({
			args: [90, 45],
			name: 'test-base',
			partID: 'test-part',
		})
	})

	it("shows the spin error in the section's error indicator", async () => {
		renderSubject()
		await fireEvent.click(screen.getByRole('button', { name: /execute/iu }))
		await mutationCall('spin').reject(new Error('base refused spin'))

		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'Spin: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/base refused spin/iu)).toBeInTheDocument()
	})
})

describe('Base Spin widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
