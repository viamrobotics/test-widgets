import * as Sentry from '@sentry/svelte'
import { getDefaultNormalizer, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from './BoundaryError.spec.svelte'

vi.mock('@sentry/svelte')

const keepLineBreaks = getDefaultNormalizer({ collapseWhitespace: false })

describe('<Boundary>', () => {
	let user: ReturnType<typeof userEvent.setup>

	beforeEach(() => {
		user = userEvent.setup()
	})

	it('shows an error fallback when a child throws', () => {
		render(Subject)

		expect(screen.getByRole('alert').textContent).toMatch(/something went wrong/iu)
		expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
		expect(screen.getByRole('button', { name: /error details/iu })).toBeInTheDocument()
	})

	it('reveals the error when "Error details" is clicked', async () => {
		render(Subject)
		expect(screen.queryByText(/test error/u)).not.toBeInTheDocument()

		await user.click(screen.getByRole('button', { name: /error details/iu }))

		expect(screen.getByText(/test error/u)).toBeVisible()
	})

	it('reports the error to Sentry', () => {
		const error = new Error('test error')

		render(Subject, { error })

		expect(Sentry.captureException).toHaveBeenCalledWith(error)
	})

	it.each([
		{
			shape: 'a Firefox or Safari stack, which holds only the call frames',
			stack:
				'throwError@http://localhost/boundary-error.spec.svelte:11:9\n@http://localhost/boundary-error.spec.svelte:16:25',
			shown:
				'Error: test error\nthrowError@http://localhost/boundary-error.spec.svelte:11:9\n@http://localhost/boundary-error.spec.svelte:16:25',
		},
		{
			shape: 'a Chromium stack, which already opens with the message',
			stack:
				'Error: test error\n    at throwError (http://localhost/boundary-error.spec.svelte:11:9)',
			shown:
				'Error: test error\n    at throwError (http://localhost/boundary-error.spec.svelte:11:9)',
		},
		{ shape: 'an error with no stack', stack: undefined, shown: 'Error: test error' },
	])('shows the message once for $shape', async ({ stack, shown }) => {
		render(Subject, { error: Object.assign(new Error('test error'), { stack }) })

		await user.click(screen.getByRole('button', { name: /error details/iu }))

		expect(screen.getByText(shown, { normalizer: keepLineBreaks })).toBeInTheDocument()
	})

	it('remounts children when "Try again" is clicked', async () => {
		render(Subject, { recovers: true })

		await user.click(screen.getByRole('button', { name: 'Try again' }))

		expect(screen.getByText('recovered')).toBeInTheDocument()
		expect(screen.queryByRole('alert')).not.toBeInTheDocument()
	})

	it('closes the error details again on "Try again"', async () => {
		render(Subject)
		await user.click(screen.getByRole('button', { name: /error details/iu }))
		expect(screen.getByText(/test error/u)).toBeVisible()

		await user.click(screen.getByRole('button', { name: 'Try again' }))

		expect(screen.getByText(/something went wrong/iu)).toBeVisible()
		expect(screen.queryByText(/test error/u)).not.toBeInTheDocument()
	})
})
