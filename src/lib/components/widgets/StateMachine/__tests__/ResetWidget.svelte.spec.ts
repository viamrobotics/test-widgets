import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { statusLine } from '#lib/components/__tests__/fixtures/locators.js'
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

	it('announces Reset when the Reset succeeds', async () => {
		renderSubject()
		await pressReset()

		await mutationCall('reset').resolve()

		await vi.waitFor(() => {
			expect(statusLine()).toHaveTextContent('Reset')
			expect(statusLine()).not.toHaveClass('text-danger-dark')
		})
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
