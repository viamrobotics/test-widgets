import { fireEvent, render, screen } from '@testing-library/svelte'
import { describe, expect, it } from 'vitest'

import {
	disabledQuery,
	failedQuery,
	loadingQuery,
	namedError,
	notFound,
	successQuery,
} from '../Section/__tests__/fixtures/section-errors'
import Subject from './ApiSectionError.spec.svelte'
import Queried from './ApiSectionQueries.spec.svelte'

function notFoundQuery() {
	return failedQuery(notFound())
}

function indicator(name: string) {
	return screen.getByRole('button', { name })
}

describe('<ApiSection>', () => {
	it('contains a render error to its own section so sibling sections still render', () => {
		render(Subject)

		expect(screen.getByRole('heading', { name: 'IsMoving' })).toBeInTheDocument()
		expect(screen.getByText(/something went wrong/iu)).toBeInTheDocument()
		expect(screen.getByRole('heading', { name: 'Stop' })).toBeInTheDocument()
		expect(screen.getByText('still standing')).toBeInTheDocument()
	})

	it('links the method heading to its docs and renders the subheading and content', () => {
		render(Subject)

		expect(screen.getByRole('heading', { name: 'GetPosition' })).toBeInTheDocument()
		expect(screen.getByRole('link', { name: 'GetPosition' })).toHaveAttribute(
			'href',
			'https://docs.viam.com/reference/apis/components/servo/#getposition'
		)

		expect(screen.getByRole('button', { name: 'GetPosition: No errors' })).toBeInTheDocument()
		expect(screen.queryByRole('link', { name: 'GetPosition docs' })).not.toBeInTheDocument()
		expect(screen.getByText('Where the servo is')).toBeInTheDocument()
		expect(screen.getByText('Updates automatically')).toBeInTheDocument()
	})

	it('spreads extra props onto its section element', () => {
		render(Queried, { queries: [successQuery()] })

		expect(screen.getByTestId('section').tagName).toBe('SECTION')
	})

	it('keeps the content and raises the indicator when a query fails', async () => {
		render(Queried, { queries: [notFoundQuery()] })

		expect(screen.getByText('content')).toBeInTheDocument()
		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()

		await fireEvent.focusIn(indicator('GetPosition: 1 error, copy to clipboard'))

		expect(screen.getByText('ConnectionError: Resource not found')).toBeInTheDocument()
	})

	it('lists every distinct error when queries fail differently', async () => {
		render(Queried, {
			queries: [notFoundQuery(), failedQuery(namedError('ConnectionError', 'Resource unhealthy'))],
		})

		await fireEvent.focusIn(indicator('GetPosition: 2 errors, copy to clipboard'))

		expect(screen.getByText('ConnectionError: Resource not found')).toBeInTheDocument()
		expect(screen.getByText('ConnectionError: Resource unhealthy')).toBeInTheDocument()
	})

	it('shows a mutation error through the same indicator', async () => {
		const lastError = new Error('base is not powered')
		lastError.name = 'RpcError'
		render(Queried, { queries: [successQuery()], lastError })

		await fireEvent.focusIn(indicator('GetPosition: 1 error, copy to clipboard'))

		expect(screen.getByText('RpcError: base is not powered')).toBeInTheDocument()
	})

	it('keeps the content drawn under the progress bar while a query is on its first load', () => {
		render(Queried, { queries: [loadingQuery(), successQuery()] })

		expect(screen.getByRole('progressbar')).toBeInTheDocument()
		expect(screen.getByText('content').closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
	})

	it('keeps the content and marks it busy during the first load with skeleton', () => {
		render(Queried, { queries: [loadingQuery()], skeleton: true })

		expect(screen.getByText('content').closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
	})

	it('holds the error, not the placeholder, while a query that never succeeded refetches', async () => {
		const { rerender } = render(Queried, { queries: [notFoundQuery()] })

		await rerender({ queries: [loadingQuery()] })

		expect(indicator('GetPosition: 1 error, copy to clipboard')).toBeInTheDocument()
		expect(screen.getByText('content')).toBeInTheDocument()
		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
	})

	it('clears the error once every query succeeds', async () => {
		const { rerender } = render(Queried, { queries: [notFoundQuery(), successQuery()] })
		expect(indicator('GetPosition: 1 error, copy to clipboard')).toBeInTheDocument()

		await rerender({ queries: [successQuery(), successQuery()] })

		expect(indicator('GetPosition: No errors')).toBeInTheDocument()
		expect(screen.getByText('content')).toBeInTheDocument()
	})

	it('clears the error once the failing query recovers, even beside a disabled query', async () => {
		const { rerender } = render(Queried, { queries: [notFoundQuery(), disabledQuery()] })
		expect(indicator('GetPosition: 1 error, copy to clipboard')).toBeInTheDocument()

		await rerender({ queries: [successQuery(), disabledQuery()] })

		expect(indicator('GetPosition: No errors')).toBeInTheDocument()
	})
})
