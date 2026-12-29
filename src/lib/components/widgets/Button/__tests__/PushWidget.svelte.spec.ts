import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { isWholeOnRowOf } from '#lib/components/__tests__/fixtures/is-whole-on-row-of.js'
import { statusLine } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../PushWidget.svelte'

function renderSubject() {
	return render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-button' },
	})
}

async function pressPush() {
	const button = screen.getByRole('button', { name: 'Push' })
	await userEvent.click(button)
	return button
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Button Push widget', () => {
	it('sends one Push with no arguments on a press', async () => {
		renderSubject()

		await pressPush()

		expect(mutationCalls()).toHaveLength(1)
		expect(mutationCall('push').args).toEqual([])
	})

	it('ignores a press while a Push is in flight', async () => {
		renderSubject()
		const button = await pressPush()

		await userEvent.click(button)
		await userEvent.click(button)

		expect(mutationCalls()).toHaveLength(1)
	})

	it('reads disabled and says why while a Push is in flight', async () => {
		renderSubject()

		const button = await pressPush()

		expect(button).toBeDisabled()
		expect(button).not.toHaveAttribute('disabled')
		expect(button).toHaveAccessibleDescription('Wait for the push in flight to finish.')
		expect(button).not.toHaveAttribute('aria-busy')
	})

	it('announces Pushing while in flight', async () => {
		renderSubject()

		await pressPush()

		expect(statusLine()).toHaveTextContent('Pushing')
	})

	it('announces Pushed when the Push succeeds', async () => {
		renderSubject()
		await pressPush()

		await mutationCall('push').resolve()

		await vi.waitFor(() => {
			expect(statusLine()).toHaveTextContent('Pushed')
		})
	})

	it('announces Push failed when the Push fails', async () => {
		renderSubject()
		await pressPush()

		await mutationCall('push').reject(new Error('button unreachable'))

		await vi.waitFor(() => {
			expect(statusLine()).toHaveTextContent('Push failed')
		})
		expect(statusLine()).toHaveClass('text-danger-dark')

		await pressPush()

		expect(statusLine()).toHaveTextContent('Pushing')
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it('takes a press again once the Push settles', async () => {
		renderSubject()
		const button = await pressPush()

		await mutationCall('push').resolve()
		await vi.waitFor(() => {
			expect(button).not.toBeDisabled()
		})

		await userEvent.click(button)

		expect(mutationCalls()).toHaveLength(2)
	})

	it('drops the progress dots once the Push settles', async () => {
		renderSubject()
		const button = await pressPush()
		expect(button.childElementCount, 'progress dots while the Push is in flight').toBe(1)

		await mutationCall('push').resolve()
		await vi.waitFor(() => {
			expect(button).not.toBeDisabled()
		})

		expect(button.childElementCount, 'a cue or mark left inside the button').toBe(0)
	})

	it('takes a press again after the resource name changes mid-call', async () => {
		const { rerender } = renderSubject()
		const button = await pressPush()

		await rerender({ partID: 'test-part', resourceName: 'other-button' })
		await mutationCall('push').resolve()
		await vi.waitFor(() => {
			expect(button).not.toBeDisabled()
		})

		await userEvent.click(button)

		expect(mutationCalls()).toHaveLength(2)
	})

	it("shows the Push error in the section's error indicator", async () => {
		renderSubject()
		await pressPush()
		await mutationCall('push').reject(new Error('button unreachable'))

		await fireEvent.click(screen.getByRole('button', { name: 'Push: 1 error, show details' }))

		expect(screen.getByText(/button unreachable/iu)).toBeInTheDocument()
	})
})

describe('Button Push widget in a 320 px pane', () => {
	it('does not scroll horizontally while a Push is in flight', async () => {
		const { pane, root } = await renderInPane(Subject, { resourceName: 'test-button' })
		await pressPush()

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})

describe('Button Push status in a 320 px pane', () => {
	it('shows a failure whole on the row of its button', async () => {
		await renderInPane(Subject)
		await pressPush()

		await mutationCall('push').reject(new Error('refused'))

		await waitFor(() => {
			expect(screen.getByTestId('status-line').textContent.trim()).toMatch(/failed$/u)
		})

		expect(
			isWholeOnRowOf(
				screen.getByTestId('status-line'),
				screen.getByRole('button', { name: 'Push' })
			)
		).toBe(true)
	})
})
