import type { SectionQuery } from '../../useSectionErrors.svelte'

export function namedError(name: string, message: string) {
	const error = new Error(message)
	error.name = name
	return error
}

export function notFound() {
	return namedError('ConnectionError', 'Resource not found')
}

export function loadingQuery(): SectionQuery {
	return {
		error: null,
		fetchStatus: 'fetching',
		isLoading: true,
		isSuccess: false,
	}
}

export function successQuery(): SectionQuery {
	return {
		error: null,
		fetchStatus: 'idle',
		isLoading: false,
		isSuccess: true,
	}
}

export function disabledQuery(): SectionQuery {
	return {
		error: null,
		fetchStatus: 'idle',
		isLoading: false,
		isSuccess: false,
	}
}

export function failedQuery(error: Error): SectionQuery {
	return {
		error,
		fetchStatus: 'idle',
		isLoading: false,
		isSuccess: false,
	}
}
