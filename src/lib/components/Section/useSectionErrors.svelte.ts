import type { QueryObserverResult } from '@tanstack/svelte-query'

import { SvelteSet } from 'svelte/reactivity'

import { errorKey } from './error-key'

export type SectionQuery = Pick<
	QueryObserverResult,
	'error' | 'fetchStatus' | 'isLoading' | 'isSuccess'
>

export interface SectionMutation {
	error: Error | null
}

export interface SectionSources {
	queries?: SectionQuery[]
	mutations?: SectionMutation[]
}

export function dedupeErrors(errors: (Error | null)[]): Error[] {
	const present = errors.filter((error) => error !== null)
	return present.filter(
		(error, index) => present.findIndex((seen) => errorKey(seen) === errorKey(error)) === index
	)
}

/**
 * A section's distinct errors across its queries and mutations, and whether its first load is
 * still running.
 */
export function useSectionErrors(readSources: () => SectionSources) {
	let held: Error[] = []

	const queryErrors = $derived.by(() => {
		const queries = readSources().queries ?? []
		const fetchStatuses = readEach(queries, 'fetchStatus')
		const next = dedupeErrors(readEach(queries, 'error'))
		if (next.length > 0) {
			if (serializeErrors(next) !== serializeErrors(held)) {
				held = next
			}
		} else if (fetchStatuses.every((fetchStatus) => fetchStatus === 'idle')) {
			held = []
		}

		return held
	})

	// Errors that `Section.Error` parts inside the section report, e.g. an inner form's mutation.
	const reported = new SvelteSet<() => Error | null>()

	const errors = $derived.by(() => {
		const mutationErrors = (readSources().mutations ?? []).map((mutation) => mutation.error)
		const reportedErrors = [...reported].map((getError) => getError())
		return dedupeErrors([...queryErrors, ...mutationErrors, ...reportedErrors])
	})

	const isLoading = $derived(
		errors.length === 0 && readEach(readSources().queries ?? [], 'isLoading').includes(true)
	)

	return {
		get errors() {
			return errors
		},
		get isLoading() {
			return isLoading
		},
		report(getError: () => Error | null) {
			reported.add(getError)
			return () => {
				reported.delete(getError)
			}
		},
	}
}

/**
 * Reads `field` from every query, with no early exit. TanStack Query publishes a change only to a
 * field that was read before it, so a query that `some` or `every` skips keeps its old value.
 */
function readEach<Field extends keyof SectionQuery>(queries: SectionQuery[], field: Field) {
	return queries.map((query) => query[field])
}

function serializeErrors(errors: Error[]) {
	return errors.map((error) => errorKey(error)).join('\0\0')
}
