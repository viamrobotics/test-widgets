import { tick } from 'svelte'
import { vi } from 'vitest'

/** Runs the timers due now under fake timers. */
export function flush() {
	return vi.advanceTimersByTimeAsync(0)
}

/** Runs the timers due now under fake timers, then lets Svelte apply the resulting state. */
export async function settle() {
	await flush()
	await tick()
}
