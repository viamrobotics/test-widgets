import { fireEvent, render, screen } from '@testing-library/svelte'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import { mutationCall } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../SetVelocityWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-base' } },
	})

describe('Base SetVelocity widget', () => {
	it('sends setVelocity with the default values when Execute is clicked', async () => {
		renderSubject()

		await fireEvent.click(screen.getByRole('button', { name: /execute/iu }))

		expect(mutationCall('setVelocity')).toMatchObject({
			args: [
				{ x: 0, y: 50, z: 0 },
				{ x: 0, y: 0, z: 15 },
			],
			name: 'test-base',
			partID: 'test-part',
		})
	})

	it("shows the setVelocity error in the section's error indicator", async () => {
		renderSubject()
		await fireEvent.click(screen.getByRole('button', { name: /execute/iu }))
		await mutationCall('setVelocity').reject(new Error('base refused setVelocity'))

		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'SetVelocity: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/base refused setVelocity/iu)).toBeInTheDocument()
	})
})

describe('Base SetVelocity widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
