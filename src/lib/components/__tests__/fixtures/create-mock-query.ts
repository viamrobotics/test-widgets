import type { QueryObserverResult, QueryObserverSuccessResult } from '@tanstack/svelte-query'

/** A settled query whose `refetch` is the spec's own, for a component that takes queries as props. */
export function createMockQuery(
	refetch: QueryObserverSuccessResult<string>['refetch']
): QueryObserverResult {
	const query: QueryObserverSuccessResult<string> = {
		data: 'Success',
		dataUpdatedAt: 0,
		error: null,
		errorUpdatedAt: 0,
		errorUpdateCount: 0,
		failureCount: 0,
		failureReason: null,
		fetchStatus: 'idle',
		isEnabled: true,
		isError: false,
		isFetched: true,
		isFetchedAfterMount: true,
		isFetching: false,
		isInitialLoading: false,
		isLoading: false,
		isLoadingError: false,
		isPaused: false,
		isPending: false,
		isPlaceholderData: false,
		isRefetchError: false,
		isRefetching: false,
		isStale: false,
		isSuccess: true,
		promise: Promise.resolve('Success'),
		refetch,
		status: 'success',
	}

	return query
}
