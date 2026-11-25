import { flushSync } from 'svelte'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
	createRefetchIntervalStore,
	type RefetchInterval,
	RefetchIntervals,
	type RefetchIntervalStore,
} from '../refetch-interval-store.svelte'

const KEY = 'control-card-refresh/test-part/test-resource/test-scope'

const cleanups: (() => void)[] = []

const openStore = (defaultInterval?: RefetchInterval): RefetchIntervalStore => {
	let store: RefetchIntervalStore | undefined
	const cleanup = $effect.root(() => {
		store = createRefetchIntervalStore(
			() => 'test-part',
			() => 'test-resource',
			'test-scope',
			defaultInterval
		)
	})
	cleanups.push(cleanup)
	flushSync()
	if (store === undefined) throw new Error('The store was not created')
	return store
}

beforeEach(() => {
	localStorage.clear()
})

afterEach(() => {
	for (const cleanup of cleanups.splice(0)) cleanup()
})

describe('createRefetchIntervalStore', () => {
	it('starts at one second and resumes at one second with nothing stored', () => {
		const store = openStore()

		expect(store.current).toBe(RefetchIntervals.ONE_SEC)
		expect(store.resumeInterval).toBe(RefetchIntervals.ONE_SEC)
	})

	it('starts at the default interval it is given', () => {
		const store = openStore(RefetchIntervals.FIVE_SEC)

		expect(store.current).toBe(RefetchIntervals.FIVE_SEC)
	})

	it('reads the interval stored for its part, resource, and scope', () => {
		localStorage.setItem(KEY, JSON.stringify(RefetchIntervals.HALF_SEC))

		const store = openStore()

		expect(store.current).toBe(RefetchIntervals.HALF_SEC)
	})

	it('resets a stored interval that is not a known one to the default', () => {
		localStorage.setItem(KEY, JSON.stringify(123))

		const store = openStore(RefetchIntervals.FIVE_SEC)

		expect(store.current).toBe(RefetchIntervals.FIVE_SEC)
	})

	it('repairs a stored resume interval that does not poll to one second', () => {
		localStorage.setItem(`${KEY}/resume`, JSON.stringify(RefetchIntervals.MANUAL))

		const store = openStore()

		expect(store.resumeInterval).toBe(RefetchIntervals.ONE_SEC)
	})

	it('resumes at one second when it loads paused with no resume interval stored', () => {
		localStorage.setItem(KEY, JSON.stringify(RefetchIntervals.MANUAL))

		const store = openStore()

		expect(store.current).toBe(RefetchIntervals.MANUAL)
		expect(store.resumeInterval).toBe(RefetchIntervals.ONE_SEC)
	})

	it('keeps a stored resume interval that polls', () => {
		localStorage.setItem(`${KEY}/resume`, JSON.stringify(RefetchIntervals.FIVE_SEC))

		const store = openStore()

		expect(store.resumeInterval).toBe(RefetchIntervals.FIVE_SEC)
	})
})
