import { DEFAULT_JOG_QUEUE_TIMING } from '#lib/components/useJogQueue.svelte.js'
import { tick } from 'svelte'
import { vi } from 'vitest'

/** Advances fake timers past the jog queue's send debounce, then lets Svelte apply the send. */
export async function waitOutDebounce() {
	await vi.advanceTimersByTimeAsync(DEFAULT_JOG_QUEUE_TIMING.sendDebounceMs)
	await tick()
}
