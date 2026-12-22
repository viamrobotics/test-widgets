import type { QueryObserverResult } from '@tanstack/svelte-query'

/** How long a failed first read waits before it is sent again. */
export const RETRY_UNTIL_READ_MS = 5000

/**
 * Sends a read-once query again after a failure until it answers the first time, such as when the
 * page opens while the resource is still starting. Once it has data, a later failure waits for
 * Refresh. Call it during component setup.
 */
export function useRetryUntilRead(query: QueryObserverResult): void {
	$effect(() => {
		// A retry with no data goes back to pending, so a second failure runs this effect again.
		if (!query.isError || query.data !== undefined || !query.isEnabled) return

		const retryTimeout = window.setTimeout(() => {
			// A sibling widget can share this query, so its read in flight is kept.
			void query.refetch({ cancelRefetch: false })
		}, RETRY_UNTIL_READ_MS)

		return () => {
			window.clearTimeout(retryTimeout)
		}
	})
}
