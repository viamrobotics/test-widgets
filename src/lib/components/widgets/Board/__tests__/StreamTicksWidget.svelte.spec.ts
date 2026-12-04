import { screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { BoardClient } from '@viamrobotics/sdk'
import { stubClient } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { tick as flushUpdates } from 'svelte'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../StreamTicksWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

type StreamedTick = Parameters<BoardClient['streamTicks']>[1][number]

interface StreamCall {
	interrupts: string[]
	queue: StreamedTick[]
	signal: AbortSignal | undefined
	fail: (error: Error) => void
	complete: () => void
}

const LIST_NAME = 'Last 20 ticks, newest first'
const ERROR_INDICATOR = 'StreamTicks: 1 error, copy to clipboard'
const NANOSECONDS_PER_MILLISECOND = 1_000_000

const streams: StreamCall[] = []

const stubStream = () => {
	streams.length = 0
	stubClient(BoardClient, {
		callOptions: {},
		streamTicks: (interrupts, queue, _extra, options) =>
			new Promise<void>((resolve, reject) => {
				const signal = options?.signal
				streams.push({ interrupts, queue, signal, fail: reject, complete: resolve })
				signal?.addEventListener('abort', () => {
					resolve()
				})
			}),
	})
}

const renderSubject = () => {
	stubStream()
	return renderInPane(Subject, { resourceName: 'test-board' })
}

const latestStream = () => {
	const call = streams.at(-1)
	if (call === undefined) throw new Error('No stream was opened')
	return call
}

const tick = (pinName: string, high: boolean, time = 1_000_000_000): StreamedTick => ({
	pinName,
	high,
	time,
})

const typeNames = (names: string) =>
	userEvent.type(screen.getByRole('textbox', { name: 'Digital interrupts' }), names)

const pressStart = () => userEvent.click(screen.getByRole('button', { name: 'Start' }))

const pressStop = () => userEvent.click(screen.getByRole('button', { name: 'Stop' }))

const startStream = async (names: string) => {
	await typeNames(names)
	await pressStart()
}

const rowAt = (rows: HTMLElement[], index: number) => {
	const row = rows[index]
	if (row === undefined) throw new Error(`The list has no row ${index}`)
	return row
}

const tickList = () => screen.findByRole('list', { name: LIST_NAME })

const statusLine = () => screen.getByTestId('status-line')

const expectHeldBack = (button: HTMLElement, reason: string) => {
	expect(button).toBeDisabled()
	expect(button).not.toHaveAttribute('disabled')
	expect(button).not.toHaveAttribute('aria-busy')
	expect(button).toHaveAccessibleDescription(reason)
}

describe('Board StreamTicks widget', () => {
	it('names the comma format as a hint on the field', async () => {
		await renderSubject()

		expect(screen.getByRole('textbox', { name: 'Digital interrupts' })).toHaveAccessibleDescription(
			'Separate names with commas'
		)
	})

	it.each([
		{ name: 'Start', reason: 'Enter at least one interrupt name.' },
		{ name: 'Stop', reason: 'No stream is running.' },
	])('holds $name back with its reason before a stream starts', async ({ name, reason }) => {
		await renderSubject()

		expectHeldBack(screen.getByRole('button', { name }), reason)
	})

	it('holds Start back when the board is not connected', async () => {
		stubClient(BoardClient, undefined)
		await renderInPane(Subject, { resourceName: 'test-board' })

		await typeNames('d1')

		expectHeldBack(screen.getByRole('button', { name: 'Start' }), 'The board is not connected.')
	})

	it('opens the stream for the comma-separated names and locks the field', async () => {
		await renderSubject()

		await startStream('d1, d2')

		expect(latestStream().interrupts).toEqual(['d1', 'd2'])
		expect(screen.getByRole('textbox', { name: 'Digital interrupts' })).toBeDisabled()
		expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled()
		expect(screen.getByRole('button', { name: 'Stop' })).toBeEnabled()
	})

	it('drops blank entries and extra commas from the names', async () => {
		await renderSubject()

		await startStream('d1, ,d2')

		expect(latestStream().interrupts).toEqual(['d1', 'd2'])
	})

	it('lists streamed ticks newest first', async () => {
		await renderSubject()
		await startStream('d1')

		latestStream().queue.push(tick('d1', true), tick('d2', false, 2_000_000_000))

		const rows = within(await tickList()).getAllByRole('listitem')
		expect(rows).toHaveLength(2)
		expect(within(rowAt(rows, 0)).getByText('d2')).toBeInTheDocument()
		expect(within(rowAt(rows, 1)).getByText('d1')).toBeInTheDocument()
	})

	it('draws each tick with its level text and its level dot', async () => {
		await renderSubject()
		await startStream('d1')

		latestStream().queue.push(tick('d1', true), tick('d2', false, 2_000_000_000))

		const rows = within(await tickList()).getAllByRole('listitem')
		const low = rowAt(rows, 0)
		const high = rowAt(rows, 1)
		expect(low.textContent).toContain('Low')
		expect(within(low).getByRole('img', { name: 'd2 level' })).toBeInTheDocument()
		expect(high.textContent).toContain('High')
		expect(within(high).getByRole('img', { name: 'd1 level' })).toBeInTheDocument()
	})

	it('draws a tick time as hours, minutes, seconds, and milliseconds', async () => {
		await renderSubject()
		await startStream('d1')

		latestStream().queue.push(tick('d1', true, 9_042 * NANOSECONDS_PER_MILLISECOND))

		expect(within(await tickList()).getByRole('listitem').textContent).toMatch(
			/\d{2}:\d{2}:09\.042/
		)
	})

	it('keeps the newest 20 ticks and drops the oldest', async () => {
		await renderSubject()
		await startStream('d1')

		for (let index = 0; index < 25; index += 1) {
			latestStream().queue.push(tick(`tick-${index}`, true, index * NANOSECONDS_PER_MILLISECOND))
		}

		const list = await tickList()
		await vi.waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(20))
		const rows = within(list).getAllByRole('listitem')
		expect(within(rowAt(rows, 0)).getByText('tick-24')).toBeInTheDocument()
		expect(within(rowAt(rows, 19)).getByText('tick-5')).toBeInTheDocument()
	})

	it('ends the stream on Stop and enables Start again', async () => {
		await renderSubject()
		await startStream('d1')

		await pressStop()

		expect(latestStream().signal?.aborted).toBe(true)
		expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled()
		expect(screen.getByRole('button', { name: 'Stop' })).toBeDisabled()
	})

	it('writes no status line for a held-back Stop', async () => {
		await renderSubject()

		// The pointer refuses an aria-disabled button, so the press is dispatched.
		screen.getByRole('button', { name: 'Stop' }).click()
		await flushUpdates()

		expect(statusLine().textContent?.trim()).toBe('')
	})

	it('draws an empty polite status line before a stream starts', async () => {
		await renderSubject()

		expect(statusLine()).toHaveAttribute('aria-live', 'polite')
		expect(statusLine().textContent?.trim()).toBe('')
	})

	it('holds the interrupts field back while streaming without disabling it', async () => {
		await renderSubject()
		await startStream('d1')
		const field = screen.getByRole('textbox', { name: 'Digital interrupts' })

		await userEvent.type(field, ', d2')

		expect(field).not.toHaveAttribute('disabled')
		expect(field).toHaveAttribute('aria-disabled', 'true')
		expect(field).toHaveAccessibleDescription(
			expect.stringContaining('A stream is already running.')
		)
		expect(field).toHaveValue('d1')
	})

	it('announces Streaming when the stream starts', async () => {
		await renderSubject()

		await startStream('d1')

		expect(statusLine()).toHaveTextContent('Streaming')
	})

	it('announces Stream stopped after Stop', async () => {
		await renderSubject()
		await startStream('d1')

		await pressStop()

		expect(statusLine()).toHaveTextContent('Stream stopped')
	})

	it('announces Stream failed when the stream fails', async () => {
		await renderSubject()
		await startStream('d1')

		latestStream().fail(new Error('connection dropped'))

		await vi.waitFor(() => expect(statusLine()).toHaveTextContent('Stream failed'))
	})

	it('announces Stream ended when the stream completes on its own', async () => {
		await renderSubject()
		await startStream('d1')

		latestStream().complete()

		await vi.waitFor(() => expect(statusLine()).toHaveTextContent('Stream ended'))
		expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled()
	})

	it('ends the stream when the widget unmounts', async () => {
		const { unmount } = await renderSubject()
		await startStream('d1')

		unmount()

		expect(latestStream().signal?.aborted).toBe(true)
	})

	it('ends the stream when the resource name changes', async () => {
		const { rerender } = await renderSubject()
		await startStream('d1')

		await rerender({ widget: Subject, resourceName: 'other-board' })

		await vi.waitFor(() => expect(latestStream().signal?.aborted).toBe(true))
		expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled()
	})

	it('appends nothing from a stopped run after a new Start', async () => {
		await renderSubject()
		await startStream('d1')
		const staleRun = latestStream()
		await pressStop()
		await pressStart()
		expect(streams).toHaveLength(2)

		staleRun.queue.push(tick('stale', true))
		latestStream().queue.push(tick('fresh', false, 2_000_000_000))

		const rows = within(await tickList()).getAllByRole('listitem')
		expect(rows).toHaveLength(1)
		expect(rowAt(rows, 0).textContent).toContain('fresh')
	})

	it("shows a stream error in the section's error indicator", async () => {
		await renderSubject()
		await startStream('d1')

		latestStream().fail(new Error('connection dropped'))

		expect(await screen.findByRole('button', { name: ERROR_INDICATOR })).toBeInTheDocument()
	})

	it('clears the previous run ticks and error on a new Start', async () => {
		await renderSubject()
		await startStream('d1')
		latestStream().queue.push(tick('d1', true))
		await tickList()
		latestStream().fail(new Error('connection dropped'))
		await screen.findByRole('button', { name: ERROR_INDICATOR })

		await pressStart()

		expect(screen.queryByRole('list', { name: LIST_NAME })).not.toBeInTheDocument()
		expect(screen.queryByRole('button', { name: ERROR_INDICATOR })).not.toBeInTheDocument()
		expect(statusLine()).toHaveTextContent('Streaming')
	})
})

describe('Board StreamTicks widget in a 320 px pane', () => {
	it('does not scroll horizontally with a full tick list and a failed stream', async () => {
		const { pane, root } = await renderSubject()
		await startStream('d1')
		for (let index = 0; index < 20; index += 1) {
			latestStream().queue.push(
				tick(
					`a-digital-interrupt-with-a-long-name-${index}`,
					index % 2 === 0,
					Date.now() * NANOSECONDS_PER_MILLISECOND
				)
			)
		}
		await tickList()
		latestStream().fail(new Error('connection dropped'))
		await screen.findByRole('button', { name: ERROR_INDICATOR })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
