import type { QueryObserverResult } from '@tanstack/svelte-query'

import { tick } from 'svelte'

const REFETCHING_NOTICE_DELAY_MS = 250

const DEFAULT_NOTIFY_DURATION_MS = 500

type RefetchStatus = 'idle' | 'success' | 'refetching' | 'failed'

/**
 * Refetches queries on a press and tracks how it went, for a Refresh button. Call it during
 * component setup, and draw `announcement` in a live region.
 *
 * @param readNotifyDurationMs How long `status` stays `success` before it returns to `idle`.
 */
export function useManualRefetch(
	readQueries: () => QueryObserverResult[],
	readNotifyDurationMs: () => number = () => DEFAULT_NOTIFY_DURATION_MS
) {
	let refetchesInFlight = 0
	let hasFailedRefetch = false
	let isDestroyed = false
	let refetchingNoticeTimeout: number | undefined
	let idleTimeout: number | undefined

	let status = $state<RefetchStatus>('idle')
	let announcement = $state('')

	// Clearing first, then setting after a tick, makes a repeated message announce again.
	async function announceAgain(message: string) {
		announcement = ''
		await tick()
		announcement = message
	}

	async function refetch() {
		refetchesInFlight += 1
		window.clearTimeout(refetchingNoticeTimeout)
		window.clearTimeout(idleTimeout)
		// Delayed, so a quick refetch does not flash the status.
		refetchingNoticeTimeout = window.setTimeout(() => {
			status = 'refetching'
			void announceAgain('Refreshing')
		}, REFETCHING_NOTICE_DELAY_MS)

		// A refetch settles with its error rather than throwing. A rejection counts as failed too.
		const failures = await Promise.all(
			readQueries().map(async (query) => {
				try {
					const result = await query.refetch()
					return result.isError
				} catch {
					return true
				}
			})
		)

		if (failures.includes(true)) hasFailedRefetch = true
		refetchesInFlight -= 1
		if (refetchesInFlight > 0 || isDestroyed) return
		window.clearTimeout(refetchingNoticeTimeout)
		if (hasFailedRefetch) {
			hasFailedRefetch = false
			status = 'failed'
			void announceAgain('Refresh failed')
			return
		}

		status = 'success'
		void announceAgain('Refreshed')
		idleTimeout = window.setTimeout(() => {
			status = 'idle'
		}, readNotifyDurationMs())
	}

	$effect(() => {
		return () => {
			isDestroyed = true
			window.clearTimeout(refetchingNoticeTimeout)
			window.clearTimeout(idleTimeout)
		}
	})

	return {
		get status(): RefetchStatus {
			return status
		},
		/** Read by a screen reader only. */
		get announcement(): string {
			return announcement
		},
		announce(message: string) {
			announcement = message
		},
		/** Drops the last refetch's outcome, such as a failure the section has moved on from. */
		clearStatus() {
			status = 'idle'
		},
		refetch,
	}
}
