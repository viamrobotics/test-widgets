import type { QueryObserverResult } from '@tanstack/svelte-query'

import { SvelteMap } from 'svelte/reactivity'

/** The polled queries of a board control's rows, so its one poll control can refetch them all. */
export interface PolledQueries {
	/** Every registered row's queries. */
	readonly all: QueryObserverResult[]
	/** Adds a row's queries under its name. Returns the call that drops them, for the row's cleanup. */
	register: (name: string, queries: () => QueryObserverResult[]) => () => void
}

export const createPolledQueries = (): PolledQueries => {
	const byName = new SvelteMap<string, () => QueryObserverResult[]>()

	return {
		get all() {
			return [...byName.values()].flatMap((queries) => queries())
		},
		register(name, queries) {
			byName.set(name, queries)
			return () => {
				byName.delete(name)
			}
		},
	}
}
