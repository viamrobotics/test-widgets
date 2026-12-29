import '../../../../../app.css'

import type { Component, ComponentProps } from 'svelte'

import { render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { robotApi } from '@viamrobotics/sdk'
import { statusLine, statusText } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	stageRobotQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../OperationsAndSessions.svelte'
import WithQueryClientFixture, {
	type WithQueryClientProps,
} from './fixtures/WithQueryClient.svelte'

const WithQueryClient: Component<WithQueryClientProps<ComponentProps<typeof Subject>>> =
	WithQueryClientFixture

const partId = 'part-id'

function operations() {
	return [
		new robotApi.Operation({
			id: 'op-1',
			method: 'method1',
			sessionId: 'session-1',
			started: { seconds: 1000n, nanos: 0 },
		}),
		new robotApi.Operation({
			id: 'op-2',
			method: 'method2',
			sessionId: 'session-2',
			started: { seconds: 2000n, nanos: 0 },
		}),
	]
}

function killButton(method: string) {
	return screen.findByRole('button', { name: `Kill ${method}` })
}

function mount() {
	stageRobotQuery('getOperations', { data: operations() })
	render(WithQueryClient, {
		props: { widget: Subject, widgetProps: { partID: partId } },
	})
}

async function mountAndKill(method: string) {
	mount()
	await userEvent.click(await killButton(method))
}

function failKill() {
	return mutationCall('cancelOperation').reject(new Error('cancel refused'))
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('OperationsAndSessions kill failure', () => {
	it('says a kill failed', async () => {
		await mountAndKill('method1')
		await failKill()

		await expect.poll(statusText).toBe('Kill failed')
		expect(statusLine()).toHaveClass('text-danger-dark')
	})

	it('moves nothing when a kill fails, and says so on the Operations heading row', async () => {
		mount()
		const kill = await killButton('method1')
		await document.fonts.ready
		const heading = screen.getByRole('heading', { name: 'Operations' })
		const sessions = screen.getByRole('heading', { name: 'Sessions' })
		const sessionsTop = sessions.getBoundingClientRect().top
		const killTop = kill.getBoundingClientRect().top

		await userEvent.click(kill)
		await failKill()
		await expect.poll(statusText).toBe('Kill failed')

		expect(sessions.getBoundingClientRect().top).toBe(sessionsTop)
		const killAfter = await killButton('method1')
		expect(killAfter.getBoundingClientRect().top).toBe(killTop)
		const headingBox = heading.getBoundingClientRect()
		const lineBox = statusLine().getBoundingClientRect()
		expect(lineBox.top).toBeGreaterThanOrEqual(headingBox.top)
		expect(lineBox.bottom).toBeLessThanOrEqual(headingBox.bottom)
		expect(lineBox.left).toBeGreaterThan(headingBox.right)
	})

	it('clears the line on the next successful read', async () => {
		await mountAndKill('method1')
		await failKill()
		await expect.poll(statusText).toBe('Kill failed')

		stageRobotQuery('getOperations', { data: operations() })

		await expect.poll(statusText).toBe('')
	})

	it('keeps the line through a failed read', async () => {
		await mountAndKill('method1')
		await failKill()
		await expect.poll(statusText).toBe('Kill failed')

		stageRobotQuery('getOperations', {
			data: operations(),
			error: new Error('operations unavailable'),
		})

		await expect.poll(() => screen.queryByRole('button', { name: /2 errors/u })).not.toBeNull()
		expect(statusText()).toBe('Kill failed')
	})

	it('clears the line when the next kill is sent', async () => {
		await mountAndKill('method1')
		await failKill()
		await expect.poll(statusText).toBe('Kill failed')

		await userEvent.click(screen.getByRole('button', { name: 'Kill method1' }))

		expect(statusText()).toBe('')
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it('cancels the operation of the row whose Kill was clicked', async () => {
		await mountAndKill('method2')

		expect(mutationCall('cancelOperation').args).toEqual(['op-2'])
	})

	it('holds back only the Kill of the operation being cancelled while it is pending', async () => {
		await mountAndKill('method1')

		await waitFor(() => {
			expect(screen.getByRole('button', { name: 'Kill method1' })).toBeDisabled()
		})

		expect(screen.getByRole('button', { name: 'Kill method1' })).not.toHaveAttribute('disabled')
		expect(screen.getByRole('button', { name: 'Kill method1' })).not.toHaveAttribute('aria-busy')
		expect(screen.getByRole('button', { name: 'Kill method2' })).not.toBeDisabled()
	})
})
