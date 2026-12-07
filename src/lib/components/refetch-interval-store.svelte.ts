import type { ValueOf } from 'type-fest'

import { PersistedState } from 'runed'

/** How often a read refetches. Each label finishes the sentence "Updates …" in `RefetchController`. */
export const RefetchRates = {
	LIVE: 'live',
	HALF_SEC: 'every 500 ms',
	ONE_SEC: 'every second',
	FIVE_SEC: 'every 5 seconds',
	MANUAL: 'Manual refresh',
} as const

export const RefetchIntervals = {
	LIVE: 33.3333,
	HALF_SEC: 500,
	ONE_SEC: 1000,
	FIVE_SEC: 5000,
	MANUAL: false,
} as const

export const RefetchRateToInterval = Object.entries(RefetchRates).map(([rateKey, rate]) => [
	rate,
	RefetchIntervals[rateKey as keyof typeof RefetchIntervals],
]) satisfies [RefetchRate, RefetchInterval][]

export type RefetchRate = ValueOf<typeof RefetchRates>

export type RefetchInterval = ValueOf<typeof RefetchIntervals>

/** The persisted poll rate that `RefetchController` reads and writes. */
export interface RefetchIntervalStore {
	/** How often the read refetches now. `false` while paused. */
	current: RefetchInterval
	/** The rate Resume returns to. Kept beside `current`, so a reload while paused still has it. */
	resumeInterval: RefetchInterval
}

// create a persisted store for the specified partID + resourceName +
// scope. Scope is useful to differentiate multiple refresh rates per card
export function createRefetchIntervalStore(
	partID: () => string,
	resourceName: () => string,
	scope: string,
	defaultInterval: RefetchInterval = RefetchIntervals.ONE_SEC
): RefetchIntervalStore {
	const key = $derived(`control-card-refresh/${partID()}/${resourceName()}/${scope}`)

	const persisted = $derived(new PersistedState<RefetchInterval>(key, defaultInterval))
	const persistedResume = $derived(
		new PersistedState<RefetchInterval>(`${key}/resume`, RefetchIntervals.ONE_SEC)
	)

	$effect(() => {
		// Reset to default if the stored option is not a valid interval
		if (!Object.values(RefetchIntervals).includes(persisted.current)) {
			persisted.current = defaultInterval
		}
	})

	$effect(() => {
		// Resume must return to a rate that polls
		if (!isRunningInterval(persistedResume.current)) {
			persistedResume.current = RefetchIntervals.ONE_SEC
		}
	})

	return {
		get current() {
			return persisted.current
		},
		set current(value: RefetchInterval) {
			persisted.current = value
		},
		get resumeInterval() {
			return persistedResume.current
		},
		set resumeInterval(value: RefetchInterval) {
			persistedResume.current = value
		},
	}
}

function isRunningInterval(interval: RefetchInterval) {
	return interval !== RefetchIntervals.MANUAL && Object.values(RefetchIntervals).includes(interval)
}
