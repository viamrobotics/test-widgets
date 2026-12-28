import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { statusLine } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../StopWidget.svelte'

function renderSubject() {
	return render(Subject, { props: { partID: 'test-part', resourceName: 'test-state-machine' } })
}

async function pressStop() {
	await userEvent.click(screen.getByRole('button', { name: 'Stop' }))
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('StateMachine Stop widget', () => {
	it('sends one Stop with no arguments on a press', async () => {
		renderSubject()

		await pressStop()

		expect(mutationCall('stop').args).toEqual([])
	})

	it('sends again while a Stop is in flight', async () => {
		renderSubject()

		await pressStop()
		await pressStop()

		expect(mutationCalls()).toHaveLength(2)
	})

	it('announces Stopped when the Stop succeeds', async () => {
		renderSubject()
		await pressStop()

		await mutationCall('stop').resolve()

		await vi.waitFor(() => {
			expect(statusLine()).toHaveTextContent('Stopped')
			expect(statusLine()).not.toHaveClass('text-danger-dark')
		})
	})

	it('announces Stop failed when the Stop fails', async () => {
		renderSubject()
		await pressStop()

		await mutationCall('stop').reject(new Error('machine unreachable'))

		await vi.waitFor(() => {
			expect(statusLine()).toHaveTextContent('Stop failed')
			expect(statusLine()).toHaveClass('text-danger-dark')
		})
	})
})
