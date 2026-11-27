import '../../../../../app.css'

import type { Component, ComponentProps } from 'svelte'

import { render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { robotApi } from '@viamrobotics/sdk'
import {
	mutationCall,
	stageRobotQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../OperationsAndSessions.svelte'
import WithQueryClientFixture, {
	type WithQueryClientProps,
} from './__fixtures__/WithQueryClient.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const WithQueryClient: Component<WithQueryClientProps<ComponentProps<typeof Subject>>> =
	WithQueryClientFixture

const PART_ID = 'part-id'

const operations = () => [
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

const statusText = () => screen.getByTestId('status-line').textContent.trim()

const killButton = (method: string) => screen.findByRole('button', { name: `Kill ${method}` })

describe('OperationsAndSessions kill failure', () => {
	const mount = () => {
		stageRobotQuery('getOperations', { data: operations() })
		render(WithQueryClient, {
			props: { widget: Subject, widgetProps: { partID: PART_ID } },
		})
	}

	const mountAndKill = async (method: string) => {
		mount()
		await userEvent.click(await killButton(method))
	}

	const failKill = () => mutationCall('cancelOperation').reject(new Error('cancel refused'))

	it('says a kill failed', async () => {
		await mountAndKill('method1')
		await failKill()

		await expect.poll(statusText).toBe('Kill failed')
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
