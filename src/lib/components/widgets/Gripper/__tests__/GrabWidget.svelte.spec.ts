import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { isWholeOnRowOf } from '#lib/components/__tests__/fixtures/is-whole-on-row-of.js'
import { statusLine } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GrabWidget.svelte'
import { grab } from './fixtures/gripper-buttons'

const BUSY_REASON = 'Wait for the gripper to finish moving.'

function renderSubject() {
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-gripper' } },
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Gripper Grab widget', () => {
	it('sends grab with no arguments when the button is clicked', async () => {
		renderSubject()

		await fireEvent.click(grab())

		expect(mutationCalls()).toHaveLength(1)
		expect(mutationCall('grab')).toMatchObject({
			args: [],
			name: 'test-gripper',
			partID: 'test-part',
		})
	})

	it('says Grab finished when Grab returns', async () => {
		renderSubject()
		await fireEvent.click(grab())

		await mutationCall('grab').resolve()

		expect(await screen.findByText('Grab finished')).toBeInTheDocument()
	})

	it('announces Grabbing while its call is in flight', async () => {
		renderSubject()

		await fireEvent.click(grab())

		expect(screen.getByText('Grabbing')).toBeInTheDocument()
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it('holds Grab back and says why while its call is in flight', async () => {
		renderSubject()

		await fireEvent.click(grab())

		expect(grab()).toBeDisabled()
		expect(grab()).not.toHaveAttribute('disabled')
		expect(grab()).not.toHaveAttribute('aria-busy')
		expect(grab()).toHaveAccessibleDescription(BUSY_REASON)
	})

	it('says Grab failed when the call fails', async () => {
		renderSubject()
		await fireEvent.click(grab())

		await mutationCall('grab').reject(new Error('gripper refused'))

		expect(await screen.findByText('Grab failed')).toBeInTheDocument()
		expect(statusLine()).toHaveClass('text-danger-dark')
	})

	it('sends nothing for a second press while its call is in flight', async () => {
		renderSubject()
		await fireEvent.click(grab())

		await fireEvent.click(grab())

		expect(mutationCalls()).toHaveLength(1)
	})

	it("shows the grab error in the section's error indicator", async () => {
		renderSubject()
		await fireEvent.click(grab())
		await mutationCall('grab').reject(new Error('gripper refused to grab'))

		await fireEvent.click(screen.getByRole('button', { name: 'Grab: 1 error, show details' }))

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

describe('Gripper Grab status in a 320 px pane', () => {
	it('shows a failure whole on the row of its button', async () => {
		await renderInPane(Subject)
		await fireEvent.click(grab())

		await mutationCall('grab').reject(new Error('refused'))

		await waitFor(() => {
			expect(screen.getByTestId('status-line').textContent.trim()).toMatch(/failed$/u)
		})

		expect(isWholeOnRowOf(screen.getByTestId('status-line'), grab())).toBe(true)
	})
})
