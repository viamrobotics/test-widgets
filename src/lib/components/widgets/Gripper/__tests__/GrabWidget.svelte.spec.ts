import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { isShowingProgress } from '#lib/components/__tests__/fixtures/is-showing-progress.js'
import { isWholeRightOf } from '#lib/components/__tests__/fixtures/is-whole-right-of.js'
import {
	shownStatusText,
	statusLine,
	statusText,
} from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GrabWidget.svelte'
import OpenWidget from '../OpenWidget.svelte'
import { grab, open } from './fixtures/gripper-buttons'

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

	it('shows progress until Grab returns, and tells only a screen reader it is done', async () => {
		renderSubject()
		await fireEvent.click(grab())
		expect(isShowingProgress(grab())).toBe(true)

		await mutationCall('grab').resolve()

		await expect.poll(() => isShowingProgress(grab())).toBe(false)
		await expect.poll(statusText).toBe('Grab finished')
		expect(shownStatusText()).toBe('')
	})

	it('keeps its size while its call is in flight', async () => {
		renderSubject()
		const before = grab().getBoundingClientRect().width

		await fireEvent.click(grab())

		expect(grab().getBoundingClientRect().width).toBe(before)
	})

	it('holds Grab back and says why while its call is in flight', async () => {
		renderSubject()

		await fireEvent.click(grab())

		expect(grab()).toBeDisabled()
		expect(grab()).not.toHaveAttribute('disabled')
		expect(grab()).not.toHaveAttribute('aria-busy')
		expect(grab()).toHaveAccessibleDescription(BUSY_REASON)
	})

	it('shows no progress while Open is in flight', async () => {
		render(InWidgetsProvider, {
			props: {
				component: [Subject, OpenWidget],
				props: { partID: 'test-part', resourceName: 'test-gripper' },
			},
		})

		await fireEvent.click(open())

		expect(grab()).toBeDisabled()
		expect(isShowingProgress(grab())).toBe(false)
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

		expect(isWholeRightOf(screen.getByTestId('status-line'), grab())).toBe(true)
	})
})
