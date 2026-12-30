import { fireEvent, render, screen } from '@testing-library/svelte'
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
import Subject from '../ResetPositionWidget.svelte'
import { resetButton } from './fixtures/encoder-buttons'

const BUSY_REASON = 'Wait for the reset in flight to finish.'

function renderSubject() {
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-encoder' } },
	})
}

async function startReset() {
	renderSubject()
	await fireEvent.click(resetButton())
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Encoder ResetPosition widget', () => {
	it('calls the resetPosition mutation with no arguments when Set as zero is pressed', async () => {
		await startReset()

		expect(mutationCall('resetPosition').args).toEqual([])
	})

	it('holds the button back with a reason and no aria-busy while the reset is in flight', async () => {
		await startReset()

		expect(resetButton()).toBeDisabled()
		expect(resetButton()).not.toHaveAttribute('disabled')
		expect(resetButton()).not.toHaveAttribute('aria-busy')
		expect(resetButton()).toHaveAccessibleDescription(BUSY_REASON)
	})

	it('shows progress on the button while the reset is in flight', async () => {
		await startReset()

		expect(isShowingProgress(resetButton())).toBe(true)
		expect(statusText()).toBe('Setting zero')
		expect(shownStatusText()).toBe('')
	})

	it('sends no second reset for a press made while one is in flight', async () => {
		await startReset()

		await fireEvent.click(resetButton())

		expect(mutationCalls()).toHaveLength(1)
	})

	it('says a failed reset failed', async () => {
		await startReset()

		await mutationCall('resetPosition').reject(new Error('encoder refused to reset'))

		await expect.poll(statusText).toBe('Set as zero failed')
	})

	it('tells only a screen reader that the reset succeeded', async () => {
		await startReset()

		await mutationCall('resetPosition').resolve()

		await expect.poll(() => isShowingProgress(resetButton())).toBe(false)
		await expect.poll(statusText).toBe('Zero set')
		expect(shownStatusText()).toBe('')
	})

	it.each([
		{ settles: 'resolves', settle: () => mutationCall('resetPosition').resolve() },
		{
			settles: 'rejects',
			settle: () => mutationCall('resetPosition').reject(new Error('encoder refused to reset')),
		},
	])('frees the button when the reset $settles', async ({ settle }) => {
		await startReset()

		await settle()

		await expect.poll(() => isShowingProgress(resetButton())).toBe(false)
		expect(resetButton()).toBeEnabled()
	})

	it('does not hold the button back when no reset is in flight', () => {
		renderSubject()

		expect(resetButton()).toBeEnabled()
	})

	it("shows the mutation error in the section's error indicator", async () => {
		await startReset()

		await mutationCall('resetPosition').reject(new Error('encoder refused to reset'))

		expect(
			screen.getByRole('button', { name: 'ResetPosition: 1 error, show details' })
		).toBeInTheDocument()
	})
})

describe('Encoder ResetPosition widget in a 320 px pane', () => {
	it('shows a failure whole on the row of its button', async () => {
		await renderInPane(Subject)
		await fireEvent.click(resetButton())

		await mutationCall('resetPosition').reject(new Error('encoder refused to reset'))

		await expect.poll(statusText).toBe('Set as zero failed')
		expect(isWholeRightOf(statusLine(), resetButton())).toBe(true)
	})

	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject)
		await screen.findByRole('button', { name: 'Set as zero' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
