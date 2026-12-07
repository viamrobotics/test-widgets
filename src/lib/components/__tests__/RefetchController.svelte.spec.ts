import '../../../app.css'

import type { QueryObserverResult, QueryObserverSuccessResult } from '@tanstack/svelte-query'
import type { ComponentProps } from 'svelte'

import { mdiCheck, mdiRefresh } from '@mdi/js'
import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { flush } from '#lib/components/__tests__/fixtures/fake-timers.js'
import { PersistedState } from 'runed'
import { tick } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
	type RefetchInterval,
	RefetchIntervals,
	type RefetchIntervalStore,
	RefetchRates,
} from '../refetch-interval-store.svelte'
import Subject from '../RefetchController.svelte'

const STORE_KEY = 'refetch-controller-spec'

const HIT_TARGET_PX = 24

const REFETCHING_NOTICE_DELAY_MS = 250

const NOTIFY_DURATION_MS = 500

let user: ReturnType<typeof userEvent.setup>

interface ErrorState {
	isError: boolean
}

function renderSubject(props: ComponentProps<typeof Subject>) {
	return render(Subject, props)
}

function createStore(): RefetchIntervalStore {
	localStorage.removeItem(STORE_KEY)
	localStorage.removeItem(`${STORE_KEY}/resume`)
	const current = new PersistedState<RefetchInterval>(STORE_KEY, RefetchIntervals.ONE_SEC)
	const resume = new PersistedState<RefetchInterval>(
		`${STORE_KEY}/resume`,
		RefetchIntervals.ONE_SEC
	)

	return {
		get current() {
			return current.current
		},
		set current(value: RefetchInterval) {
			current.current = value
		},
		get resumeInterval() {
			return resume.current
		},
		set resumeInterval(value: RefetchInterval) {
			resume.current = value
		},
	}
}

function createMockQuery(
	refetch: QueryObserverSuccessResult<string>['refetch']
): QueryObserverResult {
	const query: QueryObserverSuccessResult<string> = {
		data: 'Success',
		dataUpdatedAt: 0,
		error: null,
		errorUpdatedAt: 0,
		errorUpdateCount: 0,
		failureCount: 0,
		failureReason: null,
		fetchStatus: 'idle',
		isEnabled: true,
		isError: false,
		isFetched: true,
		isFetchedAfterMount: true,
		isFetching: false,
		isInitialLoading: false,
		isLoading: false,
		isLoadingError: false,
		isPaused: false,
		isPending: false,
		isPlaceholderData: false,
		isRefetchError: false,
		isRefetching: false,
		isStale: false,
		isSuccess: true,
		promise: Promise.resolve('Success'),
		refetch,
		status: 'success',
	}

	return query
}

function createSubjectProps() {
	const refetchInterval = createStore()
	const queryFetchSpy = vi.fn().mockResolvedValue({ data: 'Success' })

	return {
		props: { queries: [createMockQuery(queryFetchSpy)], refetchInterval },
		queryFetchSpy,
	}
}

function status() {
	return screen.getByRole('status')
}

function iconPath(button: HTMLElement) {
	return button.querySelector('path')?.getAttribute('d')
}

async function pick(name: string) {
	await user.click(screen.getByRole('combobox', { name: 'Updates' }))
	await user.click(await screen.findByRole('option', { name }))
}

async function pauseAndGetRefresh() {
	await user.click(screen.getByRole('button', { name: 'Pause' }))
	return screen.getByRole('button', { name: 'Refresh' })
}

describe('<RefetchController>', () => {
	beforeEach(() => {
		user = userEvent.setup()
	})

	it('reads Updates beside the rate while polling', () => {
		const { props } = createSubjectProps()
		renderSubject(props)

		expect(screen.getByText('Updates')).toBeInTheDocument()
		expect(screen.getByRole('combobox', { name: 'Updates' })).toHaveTextContent(
			RefetchRates.ONE_SEC
		)

		expect(screen.queryByRole('button', { name: 'Refresh' })).not.toBeInTheDocument()
	})

	describe('on Pause', () => {
		it('stops polling', async () => {
			const { props } = createSubjectProps()
			renderSubject(props)

			await user.click(screen.getByRole('button', { name: 'Pause' }))

			expect(props.refetchInterval.current).toBe(false)
		})

		it('reads Paused', async () => {
			const { props } = createSubjectProps()
			renderSubject(props)

			await user.click(screen.getByRole('button', { name: 'Pause' }))

			expect(screen.getByText('Paused')).toBeInTheDocument()
		})

		it('swaps the rate picker out', async () => {
			const { props } = createSubjectProps()
			renderSubject(props)

			await user.click(screen.getByRole('button', { name: 'Pause' }))

			expect(screen.queryByRole('combobox', { name: 'Updates' })).not.toBeInTheDocument()
		})

		it('renames the toggle Resume and keeps focus on it', async () => {
			const { props } = createSubjectProps()
			renderSubject(props)
			const toggle = screen.getByRole('button', { name: 'Pause' })

			await user.click(toggle)

			expect(toggle).toHaveAccessibleName('Resume')
			expect(toggle).toHaveFocus()
		})

		it('announces Updates paused', async () => {
			const { props } = createSubjectProps()
			renderSubject(props)

			await user.click(screen.getByRole('button', { name: 'Pause' }))

			expect(status()).toHaveTextContent('Updates paused')
		})
	})

	it('announces Updates resumed on Resume', async () => {
		const { props } = createSubjectProps()
		renderSubject(props)
		await user.click(screen.getByRole('button', { name: 'Pause' }))

		await user.click(screen.getByRole('button', { name: 'Resume' }))

		expect(status()).toHaveTextContent('Updates resumed')
	})

	it('resumes at the rate it was paused from after the control remounts', async () => {
		const { props } = createSubjectProps()
		const first = renderSubject(props)
		await pick(RefetchRates.FIVE_SEC)
		await user.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		renderSubject(props)
		await user.click(screen.getByRole('button', { name: 'Resume' }))

		expect(props.refetchInterval.current).toBe(RefetchIntervals.FIVE_SEC)
	})

	it('gives the Pause button a hit target of at least 24 px', async () => {
		const { props } = createSubjectProps()
		renderSubject(props)
		await document.fonts.ready

		const { width, height } = screen.getByRole('button', { name: 'Pause' }).getBoundingClientRect()

		expect(width, 'the 24 px minimum target size').toBeGreaterThanOrEqual(HIT_TARGET_PX)
		expect(height, 'the 24 px minimum target size').toBeGreaterThanOrEqual(HIT_TARGET_PX)
	})

	it('gives the Refresh button a hit target of at least 24 px', async () => {
		const { props } = createSubjectProps()
		renderSubject(props)
		await user.click(screen.getByRole('button', { name: 'Pause' }))
		await document.fonts.ready

		const { width, height } = screen
			.getByRole('button', { name: 'Refresh' })
			.getBoundingClientRect()

		expect(width, 'the 24 px minimum target size').toBeGreaterThanOrEqual(HIT_TARGET_PX)
		expect(height, 'the 24 px minimum target size').toBeGreaterThanOrEqual(HIT_TARGET_PX)
	})

	it.each([
		{
			allowLive: true,
			rates: [
				RefetchRates.LIVE,
				RefetchRates.HALF_SEC,
				RefetchRates.ONE_SEC,
				RefetchRates.FIVE_SEC,
			],
		},
		{
			allowLive: false,
			rates: [RefetchRates.HALF_SEC, RefetchRates.ONE_SEC, RefetchRates.FIVE_SEC],
		},
	])('lists $rates when allowLive is $allowLive', async ({ allowLive, rates }) => {
		const { props } = createSubjectProps()
		renderSubject({ ...props, allowLive })

		await user.click(screen.getByRole('combobox', { name: 'Updates' }))
		const options = await screen.findAllByRole('option')

		expect(options.map((option) => option.textContent.trim())).toEqual(rates)
	})

	it.each([
		{ allowLive: false, rate: RefetchRates.HALF_SEC, interval: RefetchIntervals.HALF_SEC },
		{ allowLive: false, rate: RefetchRates.FIVE_SEC, interval: RefetchIntervals.FIVE_SEC },
		{ allowLive: true, rate: RefetchRates.LIVE, interval: RefetchIntervals.LIVE },
	])(
		'sets the interval to $interval when $rate is picked',
		async ({ allowLive, rate, interval }) => {
			const { props } = createSubjectProps()
			renderSubject({ ...props, allowLive })

			await pick(rate)

			expect(props.refetchInterval.current).toBe(interval)
		}
	)

	it('drops a stored live rate to one second when live is not offered', async () => {
		const { props } = createSubjectProps()
		props.refetchInterval.current = RefetchIntervals.LIVE
		renderSubject(props)
		await tick()

		expect(props.refetchInterval.current).toBe(RefetchIntervals.ONE_SEC)
		expect(screen.getByRole('combobox', { name: 'Updates' })).toHaveTextContent(
			RefetchRates.ONE_SEC
		)
	})

	describe('refreshing while paused', () => {
		beforeEach(() => {
			vi.useFakeTimers()
			user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTimeAsync(ms) })
		})

		afterEach(() => {
			vi.useRealTimers()
		})

		it('refetches the query on each Refresh press', async () => {
			const { props, queryFetchSpy } = createSubjectProps()
			renderSubject(props)
			const refetchButton = await pauseAndGetRefresh()

			await user.click(refetchButton)
			await user.click(refetchButton)
			await user.click(refetchButton)

			expect(queryFetchSpy).toHaveBeenCalledTimes(3)
		})

		it('announces Refreshed once the refetch settles', async () => {
			const { props } = createSubjectProps()
			renderSubject({ ...props, refetchNotifyDurationMs: NOTIFY_DURATION_MS })
			const refetchButton = await pauseAndGetRefresh()

			await user.click(refetchButton)
			await flush()

			expect(status()).toHaveTextContent('Refreshed')
		})

		it('swaps the check icon back to the refresh icon after the notify duration', async () => {
			const { props } = createSubjectProps()
			renderSubject({ ...props, refetchNotifyDurationMs: NOTIFY_DURATION_MS })
			const refetchButton = await pauseAndGetRefresh()

			await user.click(refetchButton)
			await flush()
			expect(iconPath(refetchButton)).toBe(mdiCheck)

			await vi.advanceTimersByTimeAsync(NOTIFY_DURATION_MS)

			expect(iconPath(refetchButton)).toBe(mdiRefresh)
		})

		it('holds Refreshing until the last of two overlapping refreshes settles', async () => {
			const { props, queryFetchSpy } = createSubjectProps()
			const settles: ((result: ErrorState) => void)[] = []
			queryFetchSpy.mockImplementation(
				() =>
					new Promise<ErrorState>((resolve) => {
						settles.push(resolve)
					})
			)

			renderSubject(props)
			const refetchButton = await pauseAndGetRefresh()
			await user.click(refetchButton)
			await user.click(refetchButton)
			await vi.advanceTimersByTimeAsync(REFETCHING_NOTICE_DELAY_MS)
			expect(status()).toHaveTextContent('Refreshing')

			settles[0]?.({ isError: false })
			await flush()
			expect(status()).toHaveTextContent('Refreshing')

			settles[1]?.({ isError: false })
			await flush()
			expect(status()).toHaveTextContent('Refreshed')
		})

		it('clears the status before a second Refreshed, so it is announced again', async () => {
			const { props } = createSubjectProps()
			renderSubject(props)
			const refetchButton = await pauseAndGetRefresh()
			await user.click(refetchButton)
			await flush()
			expect(status()).toHaveTextContent('Refreshed')
			const records: MutationRecord[] = []
			const observer = new MutationObserver((batch) => {
				records.push(...batch)
			})

			observer.observe(status(), {
				characterData: true,
				characterDataOldValue: true,
				childList: true,
				subtree: true,
			})

			await user.click(refetchButton)
			await flush()

			observer.disconnect()
			expect(records.map((record) => record.oldValue?.trim())).toEqual(['Refreshed', ''])
			expect(status()).toHaveTextContent('Refreshed')
		})

		it('announces Refresh failed when a refetch settles with an error', async () => {
			const { props, queryFetchSpy } = createSubjectProps()
			queryFetchSpy.mockResolvedValue({ isError: true })
			renderSubject(props)
			const refetchButton = await pauseAndGetRefresh()

			await user.click(refetchButton)
			await flush()

			expect(status()).toHaveTextContent('Refresh failed')
			expect(status()).not.toHaveTextContent('Refreshed')
		})

		it('labels the paused row Refresh failed when a refetch settles with an error', async () => {
			const { props, queryFetchSpy } = createSubjectProps()
			queryFetchSpy.mockResolvedValue({ isError: true })
			renderSubject(props)
			const refetchButton = await pauseAndGetRefresh()

			await user.click(refetchButton)
			await flush()

			expect(
				screen.getByText('Refresh failed', { selector: 'span:not([role])' }),
				'the visible label is a plain span with no role to query by'
			).toBeVisible()
		})

		it('announces Refresh failed when any one of two queries fails', async () => {
			const { props } = createSubjectProps()
			const failing = createMockQuery(vi.fn().mockRejectedValue(new Error('unreachable')))
			renderSubject({ ...props, queries: [...props.queries, failing] })
			const refetchButton = await pauseAndGetRefresh()

			await user.click(refetchButton)
			await flush()

			expect(status()).toHaveTextContent('Refresh failed')
		})

		it('clears the failed label on the next Resume', async () => {
			const { props, queryFetchSpy } = createSubjectProps()
			queryFetchSpy.mockResolvedValue({ isError: true })
			renderSubject(props)
			const refetchButton = await pauseAndGetRefresh()
			await user.click(refetchButton)
			await flush()

			await user.click(screen.getByRole('button', { name: 'Resume' }))
			await user.click(screen.getByRole('button', { name: 'Pause' }))

			expect(screen.getByText('Paused')).toBeInTheDocument()
			expect(screen.queryByText('Refresh failed')).not.toBeInTheDocument()
		})

		it('announces Refreshed, not Refresh failed, when a refresh after a failure succeeds', async () => {
			const { props, queryFetchSpy } = createSubjectProps()
			queryFetchSpy.mockResolvedValueOnce({ isError: true }).mockResolvedValue({ isError: false })
			renderSubject(props)
			const refetchButton = await pauseAndGetRefresh()
			await user.click(refetchButton)
			await flush()
			expect(status()).toHaveTextContent('Refresh failed')

			await user.click(refetchButton)
			await flush()

			expect(status()).toHaveTextContent('Refreshed')
			expect(status()).not.toHaveTextContent('Refresh failed')
		})
	})
})
