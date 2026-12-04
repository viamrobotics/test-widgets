import { PersistedState } from 'runed'
import { untrack } from 'svelte'

export interface StartGate {
	/** Whether the feed runs: the saved choice, until `start`, `stop`, or the checkbox changes it. */
	readonly isRunning: boolean
	/** The "Start feed automatically" checkbox. Setting it saves the choice and starts or stops the feed to match. */
	startsAutomatically: boolean
	start: () => void
	stop: () => void
}

interface RunChoice {
	key: string
	isRunning: boolean
}

/**
 * Whether a media feed runs, and the saved "Start feed automatically" choice it starts from.
 *
 * @param key The storage key. A new key, such as for another camera, starts from that key's saved
 *   choice. The key stores `true` to wait, so the checkbox shows the inverse.
 * @param waitsByDefault What to store under a key that holds nothing yet.
 */
export const createStartGate = (key: () => string, waitsByDefault: boolean): StartGate => {
	// A string, so a source that refreshes to an equal key, such as a polled machine, keeps the store.
	const storageKey = $derived(key())
	const waitToStart = $derived(new PersistedState(storageKey, waitsByDefault))

	// The press lives in `$state`, not as a value written over a `$derived`. A written-over derived
	// drops the value whenever it recomputes, and a machine refresh recomputed it within a second.
	let choice = $state<RunChoice>()

	const isRunning = $derived.by(() => {
		if (choice?.key === storageKey) return choice.isRunning
		const saved = waitToStart
		return untrack(() => !saved.current)
	})

	const choose = (running: boolean) => {
		choice = { key: storageKey, isRunning: running }
	}

	return {
		get isRunning() {
			return isRunning
		},
		get startsAutomatically() {
			return !waitToStart.current
		},
		set startsAutomatically(checked) {
			waitToStart.current = !checked
			choose(checked)
		},
		start: () => {
			choose(true)
		},
		stop: () => {
			choose(false)
		},
	}
}
