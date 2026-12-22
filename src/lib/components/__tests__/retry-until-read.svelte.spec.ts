import { QueryClient } from '@tanstack/svelte-query'
import { render, screen } from '@testing-library/svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { RETRY_UNTIL_READ_MS } from '../retry-until-read.svelte'
import { settle } from './fixtures/fake-timers'
import ReadOnceQuery from './fixtures/ReadOnceQuery.svelte'

async function renderRead(read: () => Promise<string>) {
	const view = render(ReadOnceQuery, { props: { queryClient: new QueryClient(), read } })
	await settle()
	return view
}

async function waitOutRetry() {
	await vi.advanceTimersByTimeAsync(RETRY_UNTIL_READ_MS)
	await settle()
}

describe('useRetryUntilRead', () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('keeps retrying a failed first read until it answers, then stops', async () => {
		const read = vi
			.fn<() => Promise<string>>()
			.mockRejectedValueOnce(new Error('still starting'))
			.mockRejectedValueOnce(new Error('still starting'))
			.mockResolvedValue('the properties')
		await renderRead(read)
		expect(read, 'on mount').toHaveBeenCalledTimes(1)

		await waitOutRetry()
		expect(read, 'after one wait').toHaveBeenCalledTimes(2)

		await waitOutRetry()
		expect(screen.getByText('the properties')).toBeInTheDocument()

		await waitOutRetry()
		expect(read, 'once it has answered').toHaveBeenCalledTimes(3)
	})

	it('leaves a failure after the first answer to Refresh', async () => {
		const read = vi
			.fn<() => Promise<string>>()
			.mockResolvedValueOnce('the properties')
			.mockRejectedValue(new Error('unreachable'))
		await renderRead(read)
		screen.getByRole('button', { name: 'Refresh' }).click()
		await settle()

		await waitOutRetry()

		expect(read, 'the mount and the press').toHaveBeenCalledTimes(2)
	})

	it('sends no retry after it unmounts', async () => {
		const read = vi.fn<() => Promise<string>>().mockRejectedValue(new Error('still starting'))
		const { unmount } = await renderRead(read)

		unmount()
		await waitOutRetry()

		expect(read).toHaveBeenCalledTimes(1)
	})
})
