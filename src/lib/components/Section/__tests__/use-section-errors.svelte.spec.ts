import { describe, expect, it } from 'vitest'

import { errorKey } from '../error-key'
import { dedupeErrors, type SectionSources, useSectionErrors } from '../use-section-errors.svelte'
import {
	failedQuery,
	loadingQuery,
	namedError,
	notFound,
	successQuery,
} from './__fixtures__/section-errors'

const trackSection = (initial: SectionSources) => {
	const sources = $state(initial)
	return { sources, section: useSectionErrors(() => sources) }
}

describe('dedupeErrors', () => {
	it('returns one error when several have the same name and message', () => {
		const errors = dedupeErrors([
			namedError('ConnectionError', 'Resource not found'),
			namedError('ConnectionError', 'Resource not found'),
		])

		expect(errors.map((error) => error.message)).toEqual(['Resource not found'])
	})

	it('keeps every distinct error in order', () => {
		const errors = dedupeErrors([
			namedError('ConnectionError', 'Resource unhealthy'),
			namedError('ConnectionError', 'Resource not found'),
		])

		expect(errors.map((error) => error.message)).toEqual([
			'Resource unhealthy',
			'Resource not found',
		])
	})

	it('ignores null entries beside a real error', () => {
		const error = namedError('ConnectionError', 'Resource not found')

		expect(dedupeErrors([null, error, null])).toEqual([error])
	})

	it('treats a different name with the same message as a distinct error', () => {
		const errors = dedupeErrors([
			namedError('ConnectionError', 'timed out'),
			namedError('TimeoutError', 'timed out'),
		])

		expect(errors.map((error) => error.name)).toEqual(['ConnectionError', 'TimeoutError'])
	})
})

describe('errorKey', () => {
	it('is the same for errors with the same name and message', () => {
		expect(errorKey(notFound())).toBe(errorKey(notFound()))
	})

	it('differs when only the name differs', () => {
		expect(errorKey(namedError('ConnectionError', 'timed out'))).not.toBe(
			errorKey(namedError('TimeoutError', 'timed out'))
		)
	})

	it('differs when the name and message split at a different place', () => {
		expect(errorKey(namedError('ab', 'c'))).not.toBe(errorKey(namedError('a', 'bc')))
	})
})

describe('useSectionErrors', () => {
	it('counts one error when two queries fail the same way', () => {
		const { section } = trackSection({
			queries: [failedQuery(notFound()), failedQuery(notFound())],
		})

		expect(section.errors).toHaveLength(1)
	})

	it('holds the error while its query refetches', () => {
		const error = notFound()
		const { sources, section } = trackSection({ queries: [failedQuery(error)] })
		expect(section.errors).toEqual([error])

		sources.queries = [loadingQuery()]

		expect(section.errors).toEqual([error])
	})

	it('holds the error while any query is still fetching', () => {
		const error = notFound()
		const { sources, section } = trackSection({ queries: [failedQuery(error), loadingQuery()] })
		expect(section.errors).toEqual([error])

		sources.queries = [successQuery(), loadingQuery()]

		expect(section.errors).toEqual([error])
	})

	it('clears the held error once every query is idle', () => {
		const { sources, section } = trackSection({ queries: [failedQuery(notFound())] })
		expect(section.errors).toHaveLength(1)

		sources.queries = [successQuery()]

		expect(section.errors).toEqual([])
	})

	it('replaces the held error with a new one', () => {
		const next = namedError('RpcError', 'base is not powered')
		const { sources, section } = trackSection({ queries: [failedQuery(notFound())] })
		expect(section.errors).toHaveLength(1)

		sources.queries = [failedQuery(next)]

		expect(section.errors).toEqual([next])
	})

	it('is loading while a query loads and no error is held', () => {
		const { section } = trackSection({ queries: [loadingQuery()] })

		expect(section.isLoading).toBe(true)
	})

	it('is not loading once an error is held', () => {
		const { section } = trackSection({ queries: [loadingQuery(), failedQuery(notFound())] })

		expect(section.isLoading).toBe(false)
	})

	it('is not loading once every query has settled', () => {
		const { section } = trackSection({ queries: [successQuery()] })

		expect(section.isLoading).toBe(false)
	})

	it('lists a mutation error and skips a mutation with none', () => {
		const error = namedError('RpcError', 'base is not powered')
		const { section } = trackSection({ mutations: [{ error: null }, { error }] })

		expect(section.errors).toEqual([error])
	})

	it('counts one error when a mutation fails like a query', () => {
		const { section } = trackSection({
			queries: [failedQuery(notFound())],
			mutations: [{ error: notFound() }],
		})

		expect(section.errors).toHaveLength(1)
	})

	it('lists a reported error', () => {
		const error = namedError('RpcError', 'base is not powered')
		const { section } = trackSection({ queries: [] })

		section.report(() => error)

		expect(section.errors).toEqual([error])
	})

	it('drops a reported error once its unsubscribe runs', () => {
		const { section } = trackSection({ queries: [] })
		const unsubscribe = section.report(() => namedError('RpcError', 'base is not powered'))

		unsubscribe()

		expect(section.errors).toEqual([])
	})
})
