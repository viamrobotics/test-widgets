import { screen, waitFor, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { BoardClient } from '@viamrobotics/sdk'
import {
	queryRequests,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { flushSync, tick } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../BoardDigitalInterruptRow.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const METHOD = 'getDigitalInterruptValue'
const POLL_MS = 1000
const STORAGE_KEY = 'board-controls/test-part/test-board/digital-interrupts'

const stageCount = (count: number) => {
	stageQuery(BoardClient, METHOD, { data: count })
}

const stageFailedRead = () => {
	stageQuery(BoardClient, METHOD, { error: new Error('no such name') })
	flushSync()
}

const requestFor = (name: string) => {
	const request = queryRequests().findLast(
		(entry) => entry.method === METHOD && entry.args?.[0] === name
	)
	if (request === undefined) throw new Error(`No ${METHOD} query was created for ${name}`)
	return request
}

const pollIntervals = (names: string[]) =>
	names.map((name) => requestFor(name).options.refetchInterval)

const fetchCounts = (names: string[]) => names.map((name) => requestFor(name).fetches)

const renderEmpty = () => renderInPane(Subject, { resourceName: 'test-board' })

const renderSeeded = (digitalInterrupts: string[]) =>
	renderInPane<{ digitalInterrupts: string[] }>(Subject, {
		resourceName: 'test-board',
		props: { digitalInterrupts },
	})

const addName = async (name: string) => {
	const field = screen.getByRole('textbox', { name: 'Interrupt' })
	await userEvent.clear(field)
	await userEvent.type(field, name)
	await userEvent.click(screen.getByRole('button', { name: 'Add interrupt' }))
}

const renderWithNames = async (...names: string[]) => {
	const result = await renderEmpty()
	for (const name of names) await addName(name)
	return result
}

const rowHeadings = () =>
	screen.queryAllByRole('heading', { level: 4 }).map((heading) => heading.textContent?.trim())

const lastStatus = () => screen.getByTestId('status-line').textContent?.trim()

const valueReadout = () => screen.getByRole('group', { name: 'Value' })

const retryButton = () =>
	screen.getByRole('button', { name: 'Retry value of digital interrupt d1' })

const pressRetryAfter = async (restage: () => void) => {
	const retry = retryButton()
	retry.focus()
	restage()
	retry.click()
	await tick()
}

const removeButton = (name: string) =>
	screen.getByRole('button', { name: `Remove digital interrupt ${name}` })

describe('Board DigitalInterrupt', () => {
	beforeEach(() => {
		localStorage.clear()
		stageCount(1204)
	})

	describe('the polled count', () => {
		it('reads the count from the response', async () => {
			await renderWithNames('d1')

			expect(valueReadout()).toHaveTextContent('1204')
		})

		it('polls every 1000 ms', async () => {
			await renderWithNames('d1')

			expect(requestFor('d1').options.refetchInterval).toBe(POLL_MS)
		})

		it('says nothing on the status line while the read works', async () => {
			await renderWithNames('d1')

			expect(lastStatus()).toBe('')
		})

		it('draws no status role in the row, so a poll announces nothing', async () => {
			await renderWithNames('d1')

			expect(
				within(screen.getByRole('group', { name: 'd1' })).queryByRole('status')
			).not.toBeInTheDocument()
		})
	})

	describe('a failed read', () => {
		it('stops polling, shows -, and says so on the status line', async () => {
			await renderWithNames('d1')

			stageFailedRead()

			expect(requestFor('d1').options.refetchInterval, 'poll interval').toBe(false)
			expect(valueReadout(), 'value').toHaveTextContent('-')
			expect(screen.queryByText('no such name'), 'error text').not.toBeInTheDocument()
			expect(lastStatus(), 'status line').toBe('d1 is not polling')
		})

		it('reports the error to the section indicator', async () => {
			await renderWithNames('d1')

			stageFailedRead()

			expect(
				screen.getByRole('button', { name: 'Digital interrupt: 1 error, copy to clipboard' })
			).toBeVisible()
		})

		it('resumes polling once a Retry succeeds', async () => {
			await renderWithNames('d1')
			stageFailedRead()
			const fetchesBefore = requestFor('d1').fetches

			await pressRetryAfter(() => {
				stageCount(1204)
			})

			await waitFor(() => {
				expect(requestFor('d1').options.refetchInterval, 'poll interval').toBe(POLL_MS)
			})
			expect(requestFor('d1').fetches - fetchesBefore, 'reads sent by Retry').toBe(1)
			expect(valueReadout(), 'value').toHaveTextContent('1204')
			expect(lastStatus(), 'status line').toBe('')
		})

		it('keeps polling stopped when a Retry fails', async () => {
			await renderWithNames('d1')
			stageFailedRead()
			const fetchesBefore = requestFor('d1').fetches

			await userEvent.click(retryButton())
			await tick()

			expect(requestFor('d1').fetches - fetchesBefore, 'reads sent by Retry').toBe(1)
			expect(requestFor('d1').options.refetchInterval, 'poll interval').toBe(false)
			expect(lastStatus(), 'status line').toBe('d1 is not polling')
		})

		it('moves focus to the value readout when a focused Retry succeeds', async () => {
			await renderWithNames('d1')
			stageFailedRead()

			await pressRetryAfter(() => {
				stageCount(1204)
			})

			await waitFor(() => {
				expect(valueReadout().closest('[tabindex="-1"]')).toHaveFocus()
			})
		})
	})

	describe('the list', () => {
		it('polls nothing and shows only the Interrupt field until a name is added', async () => {
			await renderEmpty()

			expect(
				screen.getByRole('textbox', { name: 'Interrupt' }),
				'Interrupt field'
			).toBeInTheDocument()
			expect(rowHeadings(), 'rows').toEqual([])
			expect(queryRequests(), 'queries').toEqual([])
		})

		it('keeps the added names for this board after a reload', async () => {
			const { unmount } = await renderWithNames('d1', 'd2')
			unmount()

			await renderEmpty()

			expect(rowHeadings(), 'rows').toEqual(['d1', 'd2'])
			expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'), 'saved names').toEqual([
				'd1',
				'd2',
			])
		})

		it('seeds the list from digitalInterrupts when nothing is stored', async () => {
			await renderSeeded(['d1', 'd2'])

			expect(rowHeadings()).toEqual(['d1', 'd2'])
		})

		it('lets the stored names win over digitalInterrupts', async () => {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(['stored']))

			await renderSeeded(['d1'])

			expect(rowHeadings()).toEqual(['stored'])
		})

		it('removes the row for Remove and saves the list', async () => {
			await renderSeeded(['d1', 'd2'])

			await userEvent.click(removeButton('d1'))

			expect(rowHeadings(), 'rows').toEqual(['d2'])
			expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'), 'saved names').toEqual(['d2'])
		})

		it("moves focus to the next row's Remove when a row is removed", async () => {
			await renderSeeded(['d1', 'd2'])

			await userEvent.click(removeButton('d1'))

			expect(removeButton('d2')).toHaveFocus()
		})

		it("moves focus to the previous row's Remove when the last row is removed", async () => {
			await renderSeeded(['d1', 'd2'])

			await userEvent.click(removeButton('d2'))

			expect(removeButton('d1')).toHaveFocus()
		})

		it('moves focus to the Interrupt field when the only row is removed', async () => {
			await renderSeeded(['d1'])

			await userEvent.click(removeButton('d1'))

			expect(screen.getByRole('textbox', { name: 'Interrupt' })).toHaveFocus()
		})
	})

	describe('the status line', () => {
		it('shows the latest row text, and drops a removed row text', async () => {
			await renderWithNames('d1', 'd2')

			stageFailedRead()

			expect(lastStatus(), 'with both rows stopped').toBe('d2 is not polling')

			await userEvent.click(removeButton('d2'))

			expect(lastStatus(), 'after d2 is removed').toBe('d1 is not polling')
		})
	})

	describe('the poll control', () => {
		it('draws one Pause for the whole list of two names', async () => {
			await renderWithNames('d1', 'd2')

			expect(screen.getAllByRole('button', { name: 'Pause' })).toHaveLength(1)
		})

		it('stops every row polling for Pause', async () => {
			await renderWithNames('d1', 'd2')

			await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

			expect(pollIntervals(['d1', 'd2'])).toEqual([false, false])
		})

		it('polls every row again for Resume', async () => {
			await renderWithNames('d1', 'd2')
			await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

			await userEvent.click(screen.getByRole('button', { name: 'Resume' }))

			expect(pollIntervals(['d1', 'd2'])).toEqual([POLL_MS, POLL_MS])
		})

		it('refetches every row for Refresh while paused', async () => {
			await renderWithNames('d1', 'd2')
			await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
			const before = fetchCounts(['d1', 'd2'])

			await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

			expect(fetchCounts(['d1', 'd2']).map((count, index) => count - (before[index] ?? 0))).toEqual(
				[1, 1]
			)
		})

		it('polls at the rate the list picks, for every row', async () => {
			await renderWithNames('d1', 'd2')

			await userEvent.click(screen.getByRole('combobox', { name: 'Updates' }))
			await userEvent.click(await screen.findByRole('option', { name: 'every 5 seconds' }))

			expect(pollIntervals(['d1', 'd2'])).toEqual([5000, 5000])
		})
	})
})
