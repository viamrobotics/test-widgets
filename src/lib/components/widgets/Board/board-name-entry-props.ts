import type { RefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'

import type { PolledQueries } from './board-polled-queries'

/** Props of one named row in a board control's list. */
export interface BoardNameEntryProps {
	partID: string
	resourceName: string
	/** The pin, analog reader, or digital interrupt the row reads. */
	name: string
	/** The list's poll rate, shared by every row's polled reads. */
	refetchInterval: RefetchIntervalStore
	/** Where the row registers its polled queries for the list's Refresh. */
	polledQueries: PolledQueries
	onremove: () => void
	/** Receives the row's status text, an empty string when it has none, and whether it reports a failure. */
	onstatuschange: (text: string, isFailure: boolean) => void
}
