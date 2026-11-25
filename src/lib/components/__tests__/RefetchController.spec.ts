import '../../../app.css'

import type { QueryObserverResult } from '@tanstack/svelte-query'
import type { ComponentProps } from 'svelte'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { PersistedState } from 'runed'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
	type RefetchInterval,
	RefetchIntervals,
	type RefetchIntervalStore,
	RefetchRates,
} from '../refetch-interval-store.svelte'
import Subject from '../RefetchController.svelte'

const renderSubject = (props: ComponentProps<typeof Subject>) => {
	return render(Subject, props)
}

const STORE_KEY = 'refetch-controller-spec'

// The two persisted values `createRefetchIntervalStore` keeps, without its component effects.
const createStore = (): RefetchIntervalStore => {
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

const createMockQuery = (refetch: () => Promise<unknown>): QueryObserverResult =>
	({
		data: 'Success',
		error: null,
		isError: false,
		isLoading: false,
		isPending: false,
		isSuccess: true,
		status: 'success',
		refetch,
	}) as unknown as QueryObserverResult

const createSubjectProps = () => {
	const refetchInterval = createStore()
	const queryFetchSpy = vi.fn().mockResolvedValue({ data: 'Success' })

	return {
		props: { queries: [createMockQuery(queryFetchSpy)], refetchInterval },
		queryFetchSpy,
	}
}

// Long enough for the first refresh's continuation to run, so a missing in-flight count would show.
const FIRST_SETTLE_WAIT_MS = 50

const BUTTON_SIZE_PX = 24

describe('<RefetchController>', () => {
	let user: ReturnType<typeof userEvent.setup>

	const pick = async (name: string) => {
		await user.click(screen.getByRole('combobox', { name: 'Updates' }))
		await user.click(await screen.findByRole('option', { name }))
	}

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

	it('pauses on Pause, reads and announces Paused, and keeps focus on the same button', async () => {
		const { props } = createSubjectProps()
		renderSubject(props)

		const toggle = screen.getByRole('button', { name: 'Pause' })
		await user.click(toggle)

		expect(props.refetchInterval.current).toBe(false)
		expect(screen.getByText('Paused')).toBeInTheDocument()
		expect(screen.queryByRole('combobox', { name: 'Updates' })).not.toBeInTheDocument()
		expect(toggle).toHaveAccessibleName('Resume')
		expect(toggle).toHaveFocus()
		expect(screen.getByRole('status')).toHaveTextContent('Updates paused')

		await user.click(toggle)

		expect(screen.getByRole('status')).toHaveTextContent('Updates resumed')
	})

	it('resumes at the rate it was paused from', async () => {
		const { props } = createSubjectProps()
		renderSubject(props)
		await pick(RefetchRates.FIVE_SEC)

		await user.click(screen.getByRole('button', { name: 'Pause' }))
		await user.click(screen.getByRole('button', { name: 'Resume' }))

		expect(props.refetchInterval.current).toBe(RefetchIntervals.FIVE_SEC)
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

	it('resumes at one second when it loads paused', async () => {
		const { props } = createSubjectProps()
		props.refetchInterval.current = RefetchIntervals.MANUAL
		renderSubject(props)

		await user.click(screen.getByRole('button', { name: 'Resume' }))

		expect(props.refetchInterval.current).toBe(RefetchIntervals.ONE_SEC)
	})

	it('draws its buttons 24 px square, with the status as a polite region', async () => {
		const { props } = createSubjectProps()
		renderSubject(props)

		const pause = screen.getByRole('button', { name: 'Pause' })
		expect(pause.getBoundingClientRect().width).toBe(BUTTON_SIZE_PX)
		expect(pause.getBoundingClientRect().height).toBe(BUTTON_SIZE_PX)

		await user.click(pause)
		const refresh = screen.getByRole('button', { name: 'Refresh' })
		expect(refresh.getBoundingClientRect().width).toBe(BUTTON_SIZE_PX)
		expect(refresh.getBoundingClientRect().height).toBe(BUTTON_SIZE_PX)
		expect(screen.getByRole('status')).toHaveTextContent('Updates paused')
	})

	it('lists the rates without a manual option and sets the one picked', async () => {
		const { props } = createSubjectProps()
		renderSubject({ ...props, allowLive: true })

		await user.click(screen.getByRole('combobox', { name: 'Updates' }))
		const options = await screen.findAllByRole('option')
		expect(options.map((option) => option.textContent.trim())).toEqual([
			RefetchRates.LIVE,
			RefetchRates.HALF_SEC,
			RefetchRates.ONE_SEC,
			RefetchRates.FIVE_SEC,
		])
		await user.keyboard('{Escape}')

		await pick(RefetchRates.HALF_SEC)
		expect(props.refetchInterval.current).toBe(RefetchIntervals.HALF_SEC)
		await pick(RefetchRates.FIVE_SEC)
		expect(props.refetchInterval.current).toBe(RefetchIntervals.FIVE_SEC)
		await pick(RefetchRates.LIVE)
		expect(props.refetchInterval.current).toBe(RefetchIntervals.LIVE)
	})

	it('drops a stored live rate to one second when live is not offered', async () => {
		const { props } = createSubjectProps()
		props.refetchInterval.current = RefetchIntervals.LIVE
		renderSubject(props)

		await vi.waitFor(() => {
			expect(props.refetchInterval.current).toBe(RefetchIntervals.ONE_SEC)
		})
		expect(screen.getByRole('combobox', { name: 'Updates' })).toHaveTextContent(
			RefetchRates.ONE_SEC
		)
	})

	it('does not render a live option unless allowLive is set', async () => {
		const { props } = createSubjectProps()
		renderSubject(props)
		await user.click(screen.getByRole('combobox', { name: 'Updates' }))
		await screen.findAllByRole('option')
		expect(screen.queryByRole('option', { name: RefetchRates.LIVE })).not.toBeInTheDocument()
	})

	it('refetches the query on each Refresh press while paused, then announces Refreshed', async () => {
		const { props, queryFetchSpy } = createSubjectProps()
		renderSubject(props)

		await user.click(screen.getByRole('button', { name: 'Pause' }))
		const refetchButton = screen.getByRole('button', { name: 'Refresh' })
		await user.click(refetchButton)
		await user.click(refetchButton)
		await user.click(refetchButton)

		expect(queryFetchSpy).toHaveBeenCalledTimes(3)
		expect(refetchButton).not.toHaveAttribute('aria-busy')
		await vi.waitFor(() => {
			expect(screen.getByRole('status')).toHaveTextContent('Refreshed')
		})
	})

	it('holds Refreshing until the last of two overlapping refreshes settles', async () => {
		const { props, queryFetchSpy } = createSubjectProps()
		const settles: ((result: { isError: boolean }) => void)[] = []
		queryFetchSpy.mockImplementation(
			() =>
				new Promise<{ isError: boolean }>((resolve) => {
					settles.push(resolve)
				})
		)
		renderSubject(props)
		await user.click(screen.getByRole('button', { name: 'Pause' }))
		const refetchButton = screen.getByRole('button', { name: 'Refresh' })
		await user.click(refetchButton)
		await user.click(refetchButton)
		await vi.waitFor(() => {
			expect(screen.getByRole('status')).toHaveTextContent('Refreshing')
		})

		settles[0]?.({ isError: false })
		await new Promise((resolve) => setTimeout(resolve, FIRST_SETTLE_WAIT_MS))
		expect(screen.getByRole('status')).toHaveTextContent('Refreshing')

		settles[1]?.({ isError: false })
		await vi.waitFor(() => {
			expect(screen.getByRole('status')).toHaveTextContent('Refreshed')
		})
	})

	it('clears the status before a second Refreshed, so it is announced again', async () => {
		const { props } = createSubjectProps()
		renderSubject(props)
		await user.click(screen.getByRole('button', { name: 'Pause' }))
		const refetchButton = screen.getByRole('button', { name: 'Refresh' })
		await user.click(refetchButton)
		await vi.waitFor(() => {
			expect(screen.getByRole('status')).toHaveTextContent('Refreshed')
		})

		const texts: string[] = []
		const observer = new MutationObserver(() => {
			texts.push(screen.getByRole('status').textContent.trim())
		})
		observer.observe(screen.getByRole('status'), {
			childList: true,
			characterData: true,
			subtree: true,
		})
		await user.click(refetchButton)
		await vi.waitFor(() => {
			expect(texts.at(-1)).toBe('Refreshed')
		})
		observer.disconnect()

		expect(texts).toContain('')
	})

	it('says Refresh failed when a refetch settles with an error', async () => {
		const { props, queryFetchSpy } = createSubjectProps()
		queryFetchSpy.mockResolvedValue({ isError: true })
		renderSubject(props)
		await user.click(screen.getByRole('button', { name: 'Pause' }))

		await user.click(screen.getByRole('button', { name: 'Refresh' }))

		await vi.waitFor(() => {
			expect(screen.getByRole('status')).toHaveTextContent('Refresh failed')
		})
		expect(screen.getByText('Refresh failed', { selector: 'span:not([role])' })).toBeVisible()
		expect(screen.getByRole('status')).not.toHaveTextContent('Refreshed')
	})

	it('says Refresh failed when any one of two queries fails', async () => {
		const { props } = createSubjectProps()
		const failing = createMockQuery(vi.fn().mockRejectedValue(new Error('unreachable')))
		renderSubject({ ...props, queries: [...props.queries, failing] })
		await user.click(screen.getByRole('button', { name: 'Pause' }))

		await user.click(screen.getByRole('button', { name: 'Refresh' }))

		await vi.waitFor(() => {
			expect(screen.getByRole('status')).toHaveTextContent('Refresh failed')
		})
	})
})
