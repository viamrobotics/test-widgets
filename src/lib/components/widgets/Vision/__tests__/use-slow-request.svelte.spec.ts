import { flushSync } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useSlowRequest } from '../use-slow-request.svelte.ts'

describe('useSlowRequest', () => {
	let cleanup: (() => void) | undefined

	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		cleanup?.()
		vi.useRealTimers()
	})

	const track = () => {
		let isFetching = $state(false)
		let result: ReturnType<typeof useSlowRequest> | undefined
		cleanup = $effect.root(() => {
			result = useSlowRequest(() => isFetching)
		})
		if (!result) throw new Error('useSlowRequest did not run')
		flushSync()
		const slow = result
		return {
			slow,
			setFetching: (next: boolean) => {
				isFetching = next
				flushSync()
			},
		}
	}

	it('is not slow before the 5s threshold elapses', () => {
		const { slow, setFetching } = track()

		setFetching(true)
		vi.advanceTimersByTime(4999)

		expect(slow.isSlow).toBe(false)
	})

	it('becomes slow after the 5s threshold elapses while fetching', () => {
		const { slow, setFetching } = track()

		setFetching(true)
		vi.advanceTimersByTime(5000)

		expect(slow.isSlow).toBe(true)
	})

	it('does not become slow if fetching completes before the threshold', () => {
		const { slow, setFetching } = track()
		expect(slow.isSlow, 'before fetching').toBe(false)

		setFetching(true)
		vi.advanceTimersByTime(4000)
		setFetching(false)
		vi.advanceTimersByTime(5000)

		expect(slow.isSlow, 'after the fetch completed early').toBe(false)
	})

	it('restarts the timer when a new fetch begins', () => {
		const { slow, setFetching } = track()
		setFetching(true)
		vi.advanceTimersByTime(5000)
		expect(slow.isSlow, 'first fetch past the threshold').toBe(true)
		setFetching(false)
		expect(slow.isSlow, 'after the first fetch completes').toBe(false)

		setFetching(true)
		vi.advanceTimersByTime(4999)
		expect(slow.isSlow, 'second fetch 1 ms before the threshold').toBe(false)
		vi.advanceTimersByTime(1)

		expect(slow.isSlow, 'second fetch at the threshold').toBe(true)
	})
})
