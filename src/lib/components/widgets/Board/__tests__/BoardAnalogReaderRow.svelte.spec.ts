import { screen, waitFor, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { AnalogValue, BoardClient } from '@viamrobotics/sdk'
import { isWholeOnRowOf } from '#lib/components/__tests__/fixtures/is-whole-on-row-of.js'
import { statusText } from '#lib/components/__tests__/fixtures/locators.js'
import {
	queryRequests,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { flushSync, tick } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../BoardAnalogReaderRow.svelte'
import { rowHeadings } from './fixtures/row-headings'
import { valueReadout } from './fixtures/value-readout'

const METHOD = 'readAnalogReader'

const POLL_MS = 1000

const STORAGE_KEY = 'board-controls/test-part/test-board/analog-readers'

const MARKER_WIDTH = 2

function stageReading(reading: { value: number; minRange: number; maxRange: number }) {
	stageQuery(BoardClient, METHOD, { data: new AnalogValue({ ...reading, stepSize: 1 }) })
}

function stageFailedRead() {
	stageQuery(BoardClient, METHOD, { error: new Error('no such name') })
	flushSync()
}

function requestFor(name: string) {
	const request = queryRequests().findLast(
		(entry) => entry.method === METHOD && entry.args?.[0] === name
	)

	if (request === undefined) throw new Error(`No ${METHOD} query was created for ${name}`)
	return request
}

function pollIntervals(names: string[]) {
	return names.map((name) => requestFor(name).options.refetchInterval)
}

function fetchCounts(names: string[]) {
	return names.map((name) => requestFor(name).fetches)
}

function renderEmpty() {
	return renderInPane(Subject, { resourceName: 'test-board' })
}

function renderSeeded(analogReaders: string[]) {
	return renderInPane<{ analogReaders: string[] }>(Subject, {
		resourceName: 'test-board',
		props: { analogReaders },
	})
}

async function addName(name: string) {
	const field = screen.getByRole('textbox', { name: 'Reader' })
	await userEvent.clear(field)
	await userEvent.type(field, name)
	await userEvent.click(screen.getByRole('button', { name: 'Add reader' }))
}

async function renderWithNames(...names: string[]) {
	const result = await renderEmpty()
	for (const name of names) await addName(name)
	return result
}

function retryButton() {
	return screen.getByRole('button', { name: 'Retry value of analog reader a1' })
}

async function pressRetryAfter(restage: () => void) {
	const retry = retryButton()
	retry.focus()
	restage()
	retry.click()
	await tick()
}

function rangeGroup() {
	return screen.getByRole('group', { name: 'Range of analog reader a1' })
}

function rangeMarker() {
	const marker = rangeGroup().querySelector<HTMLElement>('[style]')
	if (marker === null) throw new Error('The range track draws no marker')
	return marker
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Board AnalogReader', () => {
	beforeEach(() => {
		localStorage.clear()
		stageReading({ value: 512, minRange: 0, maxRange: 1023 })
	})

	describe('the polled value', () => {
		it('reads the value from the response', async () => {
			await renderWithNames('a1')

			expect(valueReadout()).toHaveTextContent('512')
		})

		it('labels both ends of the range track with the reader minimum and maximum', async () => {
			await renderWithNames('a1')

			expect(within(rangeGroup()).getByText('0'), 'minimum').toBeVisible()
			expect(within(rangeGroup()).getByText('1023'), 'maximum').toBeVisible()
		})

		it('polls every 1000 ms', async () => {
			await renderWithNames('a1')

			expect(requestFor('a1').options.refetchInterval).toBe(POLL_MS)
		})

		it('says nothing on the status line while the read works', async () => {
			await renderWithNames('a1')

			expect(statusText()).toBe('')
		})

		it('draws no status role in the row, so a poll announces nothing', async () => {
			await renderWithNames('a1')

			expect(
				within(screen.getByRole('group', { name: 'a1' })).queryByRole('status')
			).not.toBeInTheDocument()
		})
	})

	describe('the range track', () => {
		it.each([
			{
				case: 'above the maximum',
				value: 5000,
				place: 'flush with the track end',
				offset: (track: number) => track - MARKER_WIDTH,
			},
			{ case: 'below the minimum', value: -40, place: 'at the track start', offset: () => 0 },
			{
				case: 'halfway',
				value: 500,
				place: 'halfway along the track',
				offset: (track: number) => track / 2,
			},
		])('puts the marker $place for a value $case', async ({ value, offset }) => {
			stageReading({ value, minRange: 0, maxRange: 1000 })

			await renderWithNames('a1')

			const marker = rangeMarker().getBoundingClientRect()
			const track = rangeMarker().parentElement?.getBoundingClientRect()
			if (!track) throw new Error('The marker has no track')
			expect(marker.left - track.left, 'the 2 px marker inside the track').toBeCloseTo(
				offset(track.width),
				1
			)
		})

		it.each([
			{ case: 'equal to the minimum', maxRange: 0 },
			{ case: 'below the minimum', maxRange: -10 },
		])('hides the track and its ends for a maximum $case', async ({ maxRange }) => {
			stageReading({ value: 0, minRange: 0, maxRange })

			await renderWithNames('a1')

			expect(
				screen.queryByRole('group', { name: 'Range of analog reader a1' }),
				'range track'
			).not.toBeInTheDocument()

			expect(valueReadout(), 'value').toHaveTextContent('0')
		})
	})

	describe('a failed read', () => {
		it('stops polling, shows -, and says so on the status line', async () => {
			await renderWithNames('a1')

			stageFailedRead()

			expect(requestFor('a1').options.refetchInterval, 'poll interval').toBe(false)
			expect(valueReadout(), 'value').toHaveTextContent('-')
			expect(screen.queryByText('no such name'), 'error text').not.toBeInTheDocument()
			expect(statusText(), 'status line').toBe('a1: Not polling')
		})

		it('reports the error to the section indicator', async () => {
			await renderWithNames('a1')

			stageFailedRead()

			expect(
				screen.getByRole('button', { name: 'Analog readers: 1 error, show details' })
			).toBeVisible()
		})

		it('resumes polling once a Retry succeeds', async () => {
			await renderWithNames('a1')
			stageFailedRead()
			expect(screen.getByTestId('status-line')).toHaveClass('text-danger-dark')
			const fetchesBefore = requestFor('a1').fetches

			await pressRetryAfter(() => {
				stageReading({ value: 512, minRange: 0, maxRange: 1023 })
			})

			await waitFor(() => {
				expect(requestFor('a1').options.refetchInterval, 'poll interval').toBe(POLL_MS)
			})

			expect(requestFor('a1').fetches - fetchesBefore, 'reads sent by Retry').toBe(1)
			expect(valueReadout(), 'value').toHaveTextContent('512')
			expect(statusText(), 'status line').toBe('')
			expect(screen.getByTestId('status-line')).not.toHaveClass('text-danger-dark')
		})

		it('keeps polling stopped when a Retry fails', async () => {
			await renderWithNames('a1')
			stageFailedRead()
			const fetchesBefore = requestFor('a1').fetches

			await userEvent.click(retryButton())
			await tick()

			expect(requestFor('a1').fetches - fetchesBefore, 'reads sent by Retry').toBe(1)
			expect(requestFor('a1').options.refetchInterval, 'poll interval').toBe(false)
			expect(statusText(), 'status line').toBe('a1: Not polling')
		})

		it('moves focus to the value readout when a focused Retry succeeds', async () => {
			await renderWithNames('a1')
			stageFailedRead()

			await pressRetryAfter(() => {
				stageReading({ value: 512, minRange: 0, maxRange: 1023 })
			})

			await waitFor(() => {
				expect(valueReadout().closest('[tabindex="-1"]')).toHaveFocus()
			})
		})
	})

	describe('the list', () => {
		it('polls nothing and shows only the Reader field until a name is added', async () => {
			await renderEmpty()

			expect(screen.getByRole('textbox', { name: 'Reader' }), 'Reader field').toBeInTheDocument()
			expect(rowHeadings(), 'rows').toEqual([])
			expect(queryRequests(), 'queries').toEqual([])
		})

		it('keeps the added names for this board after a reload', async () => {
			const { unmount } = await renderWithNames('a1', 'a2')
			unmount()

			await renderEmpty()

			expect(rowHeadings(), 'rows').toEqual(['a1', 'a2'])
			expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'), 'saved names').toEqual([
				'a1',
				'a2',
			])
		})

		it('seeds the list from analogReaders when nothing is stored', async () => {
			await renderSeeded(['a1', 'a2'])

			expect(rowHeadings()).toEqual(['a1', 'a2'])
		})

		it('lets the stored names win over analogReaders', async () => {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(['stored']))

			await renderSeeded(['a1'])

			expect(rowHeadings()).toEqual(['stored'])
		})

		it('removes the row for Remove and saves the list', async () => {
			await renderSeeded(['a1', 'a2'])

			await userEvent.click(screen.getByRole('button', { name: 'Remove analog reader a1' }))

			expect(rowHeadings(), 'rows').toEqual(['a2'])
			expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'), 'saved names').toEqual(['a2'])
		})
	})

	describe('the status', () => {
		it('sits in the row it is about', async () => {
			await renderWithNames('a1', 'a2')

			stageFailedRead()

			for (const name of ['a1', 'a2']) {
				const row = within(screen.getByRole('group', { name }))
				expect(row.getByTestId('status-line'), name).toHaveTextContent(`${name}: Not polling`)
			}
		})

		it('shows a failure whole on the row of its name and Remove button', async () => {
			await renderWithNames('a1')

			stageFailedRead()

			expect(
				isWholeOnRowOf(
					screen.getByTestId('status-line'),
					screen.getByRole('button', { name: 'Remove analog reader a1' })
				)
			).toBe(true)
		})
	})

	describe('the poll control', () => {
		it('draws one Pause for the whole list of two names', async () => {
			await renderWithNames('a1', 'a2')

			expect(screen.getAllByRole('button', { name: 'Pause' })).toHaveLength(1)
		})

		it('stops every row polling for Pause', async () => {
			await renderWithNames('a1', 'a2')

			await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

			expect(pollIntervals(['a1', 'a2'])).toEqual([false, false])
		})

		it('polls every row again for Resume', async () => {
			await renderWithNames('a1', 'a2')
			await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

			await userEvent.click(screen.getByRole('button', { name: 'Resume' }))

			expect(pollIntervals(['a1', 'a2'])).toEqual([POLL_MS, POLL_MS])
		})

		it('refetches every row for Refresh while paused', async () => {
			await renderWithNames('a1', 'a2')
			await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
			const before = fetchCounts(['a1', 'a2'])

			await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

			expect(fetchCounts(['a1', 'a2']).map((count, index) => count - (before[index] ?? 0))).toEqual(
				[1, 1]
			)
		})

		it('does not refetch a removed row for Refresh', async () => {
			await renderWithNames('a1', 'a2')
			await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
			await userEvent.click(screen.getByRole('button', { name: 'Remove analog reader a2' }))
			const removedBefore = requestFor('a2').fetches
			const keptBefore = requestFor('a1').fetches

			await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

			expect(requestFor('a2').fetches - removedBefore, 'removed row reads').toBe(0)
			expect(requestFor('a1').fetches - keptBefore, 'kept row reads').toBe(1)
		})

		it('polls at the rate the list picks, for every row', async () => {
			await renderWithNames('a1', 'a2')

			await userEvent.click(screen.getByRole('combobox', { name: 'Updates' }))
			await userEvent.click(await screen.findByRole('option', { name: 'every 5 seconds' }))

			expect(pollIntervals(['a1', 'a2'])).toEqual([5000, 5000])
		})
	})
})
