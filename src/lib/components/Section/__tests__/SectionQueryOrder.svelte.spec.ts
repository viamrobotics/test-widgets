import { QueryClient } from '@tanstack/svelte-query'
import { fireEvent, render, screen } from '@testing-library/svelte'
import { describe, expect, it, vi } from 'vitest'

import Subject from './SectionQueryOrder.spec.svelte'

// Reads the cache, not the page: showing the answer would read the field these cases leave unread.
async function untilSettled(queryClient: QueryClient, key: string) {
	await expect.poll(() => queryClient.getQueryState([key])?.fetchStatus).toBe('idle')
}

// Real queries, because a stub publishes every change and the real ones publish only fields already read.
describe('useSectionErrors with real queries', () => {
	it.each([
		{ early: 'first', late: 'second' },
		{ early: 'second', late: 'first' },
	] as const)(
		'stops loading when the $late query answers after the $early',
		async ({ early, late }) => {
			const queryClient = new QueryClient()
			const answers = {
				first: Promise.withResolvers<string>(),
				second: Promise.withResolvers<string>(),
			}
			render(Subject, {
				queryClient,
				readFirst: () => answers.first.promise,
				readSecond: () => answers.second.promise,
			})

			answers[early].resolve('answer')
			await untilSettled(queryClient, early)
			expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()

			answers[late].resolve('answer')
			await untilSettled(queryClient, late)

			await expect.poll(() => screen.queryByRole('progressbar')).toBeNull()
		}
	)

	it('drops a held error once both refetches succeed, the second query first', async () => {
		const queryClient = new QueryClient()
		const first = Promise.withResolvers<string>()
		const readFirst = vi
			.fn<() => Promise<string>>()
			.mockRejectedValueOnce(new Error('not found'))
			.mockReturnValue(first.promise)
		render(Subject, { queryClient, readFirst, readSecond: () => Promise.resolve('ready') })
		expect(await screen.findByText('not found')).toBeInTheDocument()

		await fireEvent.click(screen.getByRole('button', { name: 'Refetch' }))
		await untilSettled(queryClient, 'second')
		first.resolve('found')
		await untilSettled(queryClient, 'first')

		await expect.poll(() => screen.queryByText('not found')).toBeNull()
	})
})
