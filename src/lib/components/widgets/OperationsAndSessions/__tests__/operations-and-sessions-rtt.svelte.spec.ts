import '../../../../../app.css'

import type { Component, ComponentProps } from 'svelte'

import { QueryClient } from '@tanstack/svelte-query'
import { render, screen, waitFor } from '@testing-library/svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../OperationsAndSessions.svelte'
import WithQueryClientFixture, {
	type WithQueryClientProps,
} from './fixtures/WithQueryClient.svelte'

const WithQueryClient: Component<WithQueryClientProps<ComponentProps<typeof Subject>>> =
	WithQueryClientFixture

const partId = 'part-id'

const otherPartId = 'other-part-id'

const healthyMs = 30

const otherHealthyMs = 40

const pastWarningMs = 700

const idleMs = 600

const longestMs = 1234

const state = vi.hoisted(
	(): {
		operationsDelayMs: number
		sessionsDelayMs: number
		isConnected: boolean
		operationsFail: boolean
	} => ({
		operationsDelayMs: 0,
		sessionsDelayMs: 0,
		isConnected: true,
		operationsFail: false,
	})
)

let activeQueryClient: QueryClient

const operationsKey = keyFor(partId, 'getOperations')

function keyFor(partID: string, method: string) {
	return ['viam-svelte-sdk', 'partID', partID, 'robotClient', method]
}

function mountWidget(queryClient: QueryClient, partID = partId) {
	return render(WithQueryClient, {
		props: { widget: Subject, widgetProps: { partID }, client: queryClient },
	})
}

async function fetchedOnce(queryClient: QueryClient, partID = partId) {
	return waitFor(() => {
		expect(queryClient.getQueryState(keyFor(partID, 'getOperations'))?.status).toBe('success')
	})
}

function headerRow() {
	const row = screen.getByRole('heading', { level: 3 }).parentElement
	if (row === null) throw new Error('The heading has no row')
	return row
}

function unmeasuredPill() {
	return screen.getByText('RTT -')
}

vi.mock('@viamrobotics/svelte-sdk', async () => {
	const { createQuery } = await import('@tanstack/svelte-query')
	async function respondAfter(delayMs: number) {
		if (delayMs > 0) {
			vi.advanceTimersByTime(delayMs)
		}

		return []
	}

	async function respondToOperations() {
		await respondAfter(state.operationsDelayMs)
		if (state.operationsFail) {
			throw new Error('operations unavailable')
		}

		return []
	}

	return {
		...(await import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')),
		createRobotQuery: (client: { partID: string }, method: string) =>
			createQuery(() => ({
				queryKey: ['viam-svelte-sdk', 'partID', client.partID, 'robotClient', method],
				retry: false,
				queryFn: async () =>
					method === 'getOperations' ? respondToOperations() : respondAfter(state.sessionsDelayMs),
				enabled: () => state.isConnected,
			})),
	}
})

describe('OperationsAndSessions round trip time', () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['performance'] })
		state.operationsDelayMs = 0
		state.sessionsDelayMs = 0
		state.isConnected = true
		state.operationsFail = false
		activeQueryClient = new QueryClient()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('reads RTT - before any round trip completes', () => {
		state.isConnected = false
		mountWidget(activeQueryClient)

		expect(unmeasuredPill()).toHaveClass('badge', 'badge-neutral')
		expect(screen.queryByText(/healthy/u)).not.toBeInTheDocument()
	})

	it('reads RTT - while every poll fails', async () => {
		state.operationsFail = true
		mountWidget(activeQueryClient)

		await waitFor(() => {
			expect(activeQueryClient.getQueryState(operationsKey)?.status).toBe('error')
		})

		expect(unmeasuredPill()).toHaveClass('badge', 'badge-neutral')
		expect(screen.queryByText(/healthy/u)).not.toBeInTheDocument()
	})

	it('drops the pill back to RTT - when a read fails after a good one', async () => {
		state.operationsDelayMs = healthyMs
		mountWidget(activeQueryClient)
		await fetchedOnce(activeQueryClient)
		await screen.findByText(`RTT ${healthyMs} ms, healthy`)
		state.operationsFail = true

		await activeQueryClient.refetchQueries({ queryKey: operationsKey })

		expect(await screen.findByText('RTT -')).toHaveClass('badge', 'badge-neutral')
		expect(screen.queryByText(/healthy/u)).not.toBeInTheDocument()
	})

	it('times a first fetch from its own start, not from mount', async () => {
		state.isConnected = false
		state.operationsDelayMs = healthyMs
		mountWidget(activeQueryClient)
		vi.advanceTimersByTime(idleMs)
		state.isConnected = true

		await activeQueryClient.refetchQueries({ queryKey: operationsKey })

		expect(await screen.findByText(`RTT ${healthyMs} ms, healthy`)).toHaveClass('badge-success')
	})

	it('reads a refetch delayed past the warning threshold as failing', async () => {
		state.operationsDelayMs = healthyMs
		mountWidget(activeQueryClient)
		await fetchedOnce(activeQueryClient)
		state.operationsDelayMs = pastWarningMs

		await activeQueryClient.refetchQueries({ queryKey: operationsKey })

		expect(await screen.findByText(`RTT ${pastWarningMs} ms, failing`)).toHaveClass('badge-danger')
	})

	it.each([302, 672])(
		'keeps the header height through the first round trip at %i px',
		async (width) => {
			state.isConnected = false
			state.operationsDelayMs = longestMs
			const { container } = mountWidget(activeQueryClient)
			container.style.width = `${width}px`
			await document.fonts.ready
			const before = headerRow().getBoundingClientRect().height
			state.isConnected = true

			await activeQueryClient.refetchQueries({ queryKey: operationsKey })
			await screen.findByText(`RTT ${longestMs} ms, failing`)

			expect(headerRow().getBoundingClientRect().height).toBe(before)
		}
	)

	it('does not set the time from a manual write to the operations query', async () => {
		state.isConnected = false
		mountWidget(activeQueryClient)

		activeQueryClient.setQueryData(operationsKey, [])

		await waitFor(() => {
			expect(activeQueryClient.getQueryState(operationsKey)?.status).toBe('success')
		})

		expect(unmeasuredPill()).toBeInTheDocument()
	})

	it('ignores a round trip of another part', async () => {
		state.operationsDelayMs = healthyMs
		mountWidget(activeQueryClient)
		await screen.findByText(`RTT ${healthyMs} ms, healthy`)

		await activeQueryClient.fetchQuery({
			queryKey: keyFor(otherPartId, 'getOperations'),
			queryFn: () => {
				vi.advanceTimersByTime(pastWarningMs)
				return []
			},
		})

		expect(screen.getByText(`RTT ${healthyMs} ms, healthy`)).toBeInTheDocument()
	})

	it('ignores a round trip of another method', async () => {
		state.operationsDelayMs = healthyMs
		mountWidget(activeQueryClient)
		await screen.findByText(`RTT ${healthyMs} ms, healthy`)
		state.sessionsDelayMs = pastWarningMs

		await activeQueryClient.refetchQueries({ queryKey: keyFor(partId, 'getSessions') })

		expect(screen.getByText(`RTT ${healthyMs} ms, healthy`)).toBeInTheDocument()
	})

	it('times the operations of the new part when partID changes', async () => {
		state.operationsDelayMs = healthyMs
		const { rerender } = mountWidget(activeQueryClient)
		await screen.findByText(`RTT ${healthyMs} ms, healthy`)
		state.operationsDelayMs = otherHealthyMs

		await rerender({
			widget: Subject,
			widgetProps: { partID: otherPartId },
			client: activeQueryClient,
		})

		await fetchedOnce(activeQueryClient, otherPartId)

		expect(await screen.findByText(`RTT ${otherHealthyMs} ms, healthy`)).toBeInTheDocument()
	})
})
