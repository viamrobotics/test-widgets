import type { Component, ComponentProps } from 'svelte'

import { QueryClient } from '@tanstack/svelte-query'
import { render, screen, waitFor } from '@testing-library/svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../OperationsAndSessions.svelte'
import WithQueryClientFixture, {
	type WithQueryClientProps,
} from './__fixtures__/WithQueryClient.svelte'

const WithQueryClient: Component<WithQueryClientProps<ComponentProps<typeof Subject>>> =
	WithQueryClientFixture

const PART_ID = 'part-id'
const OTHER_PART_ID = 'other-part-id'
const HEALTHY_MS = 30
const OTHER_HEALTHY_MS = 40
const PAST_WARNING_MS = 700
const IDLE_MS = 600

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

vi.mock('@viamrobotics/svelte-sdk', async () => {
	const { createQuery } = await import('@tanstack/svelte-query')
	const respondAfter = async (delayMs: number) => {
		if (delayMs > 0) {
			vi.advanceTimersByTime(delayMs)
		}
		return []
	}
	const respondToOperations = async () => {
		await respondAfter(state.operationsDelayMs)
		if (state.operationsFail) {
			throw new Error('operations unavailable')
		}
		return []
	}
	return {
		...(await import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')),
		createRobotQuery: (client: { partID: string }, method: string) =>
			createQuery(() => ({
				queryKey: ['viam-svelte-sdk', 'partID', client.partID, 'robotClient', method],
				queryFn: async () =>
					method === 'getOperations' ? respondToOperations() : respondAfter(state.sessionsDelayMs),
				enabled: () => state.isConnected,
				retry: false,
			})),
	}
})

const keyFor = (partID: string, method: string) => [
	'viam-svelte-sdk',
	'partID',
	partID,
	'robotClient',
	method,
]

const operationsKey = keyFor(PART_ID, 'getOperations')

const mountWidget = (queryClient: QueryClient, partID = PART_ID) =>
	render(WithQueryClient, {
		props: { widget: Subject, widgetProps: { partID }, client: queryClient },
	})

const fetchedOnce = async (queryClient: QueryClient, partID = PART_ID) =>
	waitFor(() => {
		expect(queryClient.getQueryState(keyFor(partID, 'getOperations'))?.status).toBe('success')
	})

const unmeasuredPill = () => screen.getByText('RTT -')

describe('OperationsAndSessions round trip time', () => {
	let queryClient: QueryClient

	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['performance'] })
		state.operationsDelayMs = 0
		state.sessionsDelayMs = 0
		state.isConnected = true
		state.operationsFail = false
		queryClient = new QueryClient()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('reads RTT - before any round trip completes', () => {
		state.isConnected = false
		mountWidget(queryClient)

		expect(unmeasuredPill()).toHaveClass('badge', 'badge-neutral')
		expect(screen.queryByText(/healthy/u)).not.toBeInTheDocument()
	})

	it('reads RTT - while every poll fails', async () => {
		state.operationsFail = true
		mountWidget(queryClient)

		await waitFor(() => {
			expect(queryClient.getQueryState(operationsKey)?.status).toBe('error')
		})
		expect(unmeasuredPill()).toHaveClass('badge', 'badge-neutral')
		expect(screen.queryByText(/healthy/u)).not.toBeInTheDocument()
	})

	it('drops the pill back to RTT - when a read fails after a good one', async () => {
		state.operationsDelayMs = HEALTHY_MS
		mountWidget(queryClient)
		await fetchedOnce(queryClient)
		await screen.findByText(`RTT ${HEALTHY_MS} ms, healthy`)
		state.operationsFail = true

		await queryClient.refetchQueries({ queryKey: operationsKey })

		expect(await screen.findByText('RTT -')).toHaveClass('badge', 'badge-neutral')
		expect(screen.queryByText(/healthy/u)).not.toBeInTheDocument()
	})

	it('times a first fetch from its own start, not from mount', async () => {
		state.isConnected = false
		state.operationsDelayMs = HEALTHY_MS
		mountWidget(queryClient)
		vi.advanceTimersByTime(IDLE_MS)
		state.isConnected = true

		await queryClient.refetchQueries({ queryKey: operationsKey })

		expect(await screen.findByText(`RTT ${HEALTHY_MS} ms, healthy`)).toHaveClass('badge-success')
	})

	it('reads a refetch delayed past the warning threshold as failing', async () => {
		state.operationsDelayMs = HEALTHY_MS
		mountWidget(queryClient)
		await fetchedOnce(queryClient)
		state.operationsDelayMs = PAST_WARNING_MS

		await queryClient.refetchQueries({ queryKey: operationsKey })

		expect(await screen.findByText(`RTT ${PAST_WARNING_MS} ms, failing`)).toHaveClass(
			'badge-danger'
		)
	})

	it('does not set the time from a manual write to the operations query', async () => {
		state.isConnected = false
		mountWidget(queryClient)

		queryClient.setQueryData(operationsKey, [])

		await waitFor(() => {
			expect(queryClient.getQueryState(operationsKey)?.status).toBe('success')
		})
		expect(unmeasuredPill()).toBeInTheDocument()
	})

	it('ignores a round trip of another part', async () => {
		state.operationsDelayMs = HEALTHY_MS
		mountWidget(queryClient)
		await screen.findByText(`RTT ${HEALTHY_MS} ms, healthy`)

		await queryClient.fetchQuery({
			queryKey: keyFor(OTHER_PART_ID, 'getOperations'),
			queryFn: () => {
				vi.advanceTimersByTime(PAST_WARNING_MS)
				return []
			},
		})

		expect(screen.getByText(`RTT ${HEALTHY_MS} ms, healthy`)).toBeInTheDocument()
	})

	it('ignores a round trip of another method', async () => {
		state.operationsDelayMs = HEALTHY_MS
		mountWidget(queryClient)
		await screen.findByText(`RTT ${HEALTHY_MS} ms, healthy`)
		state.sessionsDelayMs = PAST_WARNING_MS

		await queryClient.refetchQueries({ queryKey: keyFor(PART_ID, 'getSessions') })

		expect(screen.getByText(`RTT ${HEALTHY_MS} ms, healthy`)).toBeInTheDocument()
	})

	it('times the operations of the new part when partID changes', async () => {
		state.operationsDelayMs = HEALTHY_MS
		const { rerender } = mountWidget(queryClient)
		await screen.findByText(`RTT ${HEALTHY_MS} ms, healthy`)
		state.operationsDelayMs = OTHER_HEALTHY_MS

		await rerender({
			widget: Subject,
			widgetProps: { partID: OTHER_PART_ID },
			client: queryClient,
		})
		await fetchedOnce(queryClient, OTHER_PART_ID)

		expect(await screen.findByText(`RTT ${OTHER_HEALTHY_MS} ms, healthy`)).toBeInTheDocument()
	})
})
