import { fireEvent, render, screen } from '@testing-library/svelte'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../GrabWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const BUSY_REASON = 'Wait for the gripper to finish moving.'

const renderSubject = () =>
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-gripper' } },
	})

const button = () => screen.getByRole('button', { name: 'Grab' })

describe('Gripper Grab widget', () => {
	it('sends grab with no arguments when the button is clicked', async () => {
		renderSubject()

		await fireEvent.click(button())

		expect(mutationCalls()).toHaveLength(1)
		expect(mutationCall('grab')).toMatchObject({
			args: [],
			name: 'test-gripper',
			partID: 'test-part',
		})
	})

	it('says Grab finished when Grab returns', async () => {
		renderSubject()
		await fireEvent.click(button())

		await mutationCall('grab').resolve()

		expect(await screen.findByText('Grab finished')).toBeInTheDocument()
	})

	it('announces Grabbing while its call is in flight', async () => {
		renderSubject()

		await fireEvent.click(button())

		expect(screen.getByText('Grabbing')).toBeInTheDocument()
	})

	it('holds Grab back and says why while its call is in flight', async () => {
		renderSubject()

		await fireEvent.click(button())

		expect(button()).toBeDisabled()
		expect(button()).not.toHaveAttribute('disabled')
		expect(button()).not.toHaveAttribute('aria-busy')
		expect(button()).toHaveAccessibleDescription(BUSY_REASON)
	})

	it('says Grab failed when the call fails', async () => {
		renderSubject()
		await fireEvent.click(button())

		await mutationCall('grab').reject(new Error('gripper refused'))

		expect(await screen.findByText('Grab failed')).toBeInTheDocument()
	})

	it('sends nothing for a second press while its call is in flight', async () => {
		renderSubject()
		await fireEvent.click(button())

		await fireEvent.click(button())

		expect(mutationCalls()).toHaveLength(1)
	})

	it("shows the grab error in the section's error indicator", async () => {
		renderSubject()
		await fireEvent.click(button())
		await mutationCall('grab').reject(new Error('gripper refused to grab'))

		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'Grab: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/gripper refused to grab/iu)).toBeInTheDocument()
	})
})

describe('Gripper Grab widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
