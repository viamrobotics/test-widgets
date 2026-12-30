import { render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { isShowingProgress } from '#lib/components/__tests__/fixtures/is-showing-progress.js'
import { isWholeRightOf } from '#lib/components/__tests__/fixtures/is-whole-right-of.js'
import {
	shownStatusText,
	statusLine,
	statusText,
} from '#lib/components/__tests__/fixtures/locators.js'
import { renderInPane } from '#lib/components/__tests__/fixtures/render-in-pane.js'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../ResetWidget.svelte'

function renderSubject() {
	return render(Subject, { props: { partID: 'test-part', resourceName: 'test-state-machine' } })
}

async function pressReset() {
	const button = screen.getByRole('button', { name: 'Reset' })
	await userEvent.click(button)
	return button
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('StateMachine Reset widget', () => {
	it('sends one Reset with no arguments on a press', async () => {
		renderSubject()

		await pressReset()

		expect(mutationCall('reset').args).toEqual([])
	})

	it('ignores a press while a Reset is in flight and says why', async () => {
		renderSubject()
		const button = await pressReset()

		await userEvent.click(button)

		expect(mutationCalls()).toHaveLength(1)
		expect(button).toBeDisabled()
		expect(button).toHaveAccessibleDescription('Wait for the reset in flight to finish.')
	})

	it('shows progress until the Reset succeeds, and tells only a screen reader it is done', async () => {
		renderSubject()
		const button = await pressReset()
		expect(isShowingProgress(button)).toBe(true)

		await mutationCall('reset').resolve()

		await vi.waitFor(() => {
			expect(isShowingProgress(button)).toBe(false)
		})
		await expect.poll(statusText).toBe('Reset')
		expect(shownStatusText()).toBe('')
	})

	it('announces Reset failed when the Reset fails', async () => {
		renderSubject()
		await pressReset()

		await mutationCall('reset').reject(new Error('machine unreachable'))

		await vi.waitFor(() => {
			expect(statusLine()).toHaveTextContent('Reset failed')
			expect(statusLine()).toHaveClass('text-danger-dark')
		})
	})
})

describe('StateMachine Reset status in a 320 px pane', () => {
	it('shows a failure whole on the row of its button', async () => {
		await renderInPane(Subject)
		await pressReset()

		await mutationCall('reset').reject(new Error('refused'))

		await waitFor(() => {
			expect(screen.getByTestId('status-line').textContent.trim()).toMatch(/failed$/u)
		})

		expect(
			isWholeRightOf(
				screen.getByTestId('status-line'),
				screen.getByRole('button', { name: 'Reset' })
			)
		).toBe(true)
	})
})
