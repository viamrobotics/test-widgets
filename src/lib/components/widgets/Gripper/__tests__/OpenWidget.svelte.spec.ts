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
import GrabWidget from '../GrabWidget.svelte'
import Subject from '../OpenWidget.svelte'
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

describe('Gripper Open widget', () => {
	it('sends open with no arguments when the button is clicked', async () => {
		renderSubject()

		await fireEvent.click(open())

		expect(mutationCalls()).toHaveLength(1)
		expect(mutationCall('open')).toMatchObject({
			args: [],
			name: 'test-gripper',
			partID: 'test-part',
		})
	})

	it('shows progress until Open returns, and tells only a screen reader it is done', async () => {
		renderSubject()
		await fireEvent.click(open())
		expect(isShowingProgress(open())).toBe(true)

		await mutationCall('open').resolve()

		await expect.poll(() => isShowingProgress(open())).toBe(false)
		await expect.poll(statusText).toBe('Opened')
		expect(shownStatusText()).toBe('')
	})

	it('keeps its size while its call is in flight', async () => {
		renderSubject()
		const before = open().getBoundingClientRect().width

		await fireEvent.click(open())

		expect(open().getBoundingClientRect().width).toBe(before)
	})

	it('holds Open back and says why while its call is in flight', async () => {
		renderSubject()

		await fireEvent.click(open())

		expect(open()).toBeDisabled()
		expect(open()).not.toHaveAttribute('disabled')
		expect(open()).not.toHaveAttribute('aria-busy')
		expect(open()).toHaveAccessibleDescription(BUSY_REASON)
	})

	it('shows no progress while Grab is in flight', async () => {
		render(InWidgetsProvider, {
			props: {
				component: [Subject, GrabWidget],
				props: { partID: 'test-part', resourceName: 'test-gripper' },
			},
		})

		await fireEvent.click(grab())

		expect(open()).toBeDisabled()
		expect(isShowingProgress(open())).toBe(false)
	})

	it('says Open failed when the call fails', async () => {
		renderSubject()
		await fireEvent.click(open())

		await mutationCall('open').reject(new Error('gripper refused'))

		expect(await screen.findByText('Open failed')).toBeInTheDocument()
		expect(statusLine()).toHaveClass('text-danger-dark')
	})

	it('sends nothing for a second press while its call is in flight', async () => {
		renderSubject()
		await fireEvent.click(open())

		await fireEvent.click(open())

		expect(mutationCalls()).toHaveLength(1)
	})

	it("shows the open error in the section's error indicator", async () => {
		renderSubject()
		await fireEvent.click(open())
		await mutationCall('open').reject(new Error('gripper refused to open'))

		await fireEvent.click(screen.getByRole('button', { name: 'Open: 1 error, show details' }))

		expect(screen.getByText(/gripper refused to open/iu)).toBeInTheDocument()
	})
})

describe('Gripper Open widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})

describe('Gripper Open status in a 320 px pane', () => {
	it('shows a failure whole on the row of its button', async () => {
		await renderInPane(Subject)
		await fireEvent.click(open())

		await mutationCall('open').reject(new Error('refused'))

		await waitFor(() => {
			expect(screen.getByTestId('status-line').textContent.trim()).toMatch(/failed$/u)
		})

		expect(isWholeRightOf(screen.getByTestId('status-line'), open())).toBe(true)
	})
})
