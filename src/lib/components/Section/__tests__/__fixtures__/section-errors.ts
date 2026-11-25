import type { SectionQuery } from '../../use-section-errors.svelte'

export const namedError = (name: string, message: string) => {
	const error = new Error(message)
	error.name = name
	return error
}

export const notFound = () => namedError('ConnectionError', 'Resource not found')

export const loadingQuery = (): SectionQuery => ({
	error: null,
	fetchStatus: 'fetching',
	isLoading: true,
	isSuccess: false,
})

export const successQuery = (): SectionQuery => ({
	error: null,
	fetchStatus: 'idle',
	isLoading: false,
	isSuccess: true,
})

export const disabledQuery = (): SectionQuery => ({
	error: null,
	fetchStatus: 'idle',
	isLoading: false,
	isSuccess: false,
})

export const failedQuery = (error: Error): SectionQuery => ({
	error,
	fetchStatus: 'idle',
	isLoading: false,
	isSuccess: false,
})
