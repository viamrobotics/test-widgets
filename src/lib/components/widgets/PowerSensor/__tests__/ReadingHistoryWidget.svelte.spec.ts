import { screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { PowerSensorClient } from '@viamrobotics/sdk'
import { stageQuery } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { flushSync, tick } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../ReadingHistoryWidget.svelte'

function stageReadings(voltage: number, current: number, power: number) {
	stageQuery(PowerSensorClient, 'getVoltage', { data: [voltage, false] })
	stageQuery(PowerSensorClient, 'getCurrent', { data: [current, false] })
	stageQuery(PowerSensorClient, 'getPower', { data: power })
}

function stageReading(voltage: number) {
	stageReadings(voltage, voltage / 10, voltage * 2)
}

function lines() {
	return screen.getAllByTestId('history-line-polyline')
}

function pointsOf(line: Element | undefined) {
	return (line?.getAttribute('points') ?? '').split(' ').filter(Boolean)
}

function sampleCounts() {
	return lines().map((line) => pointsOf(line).length)
}

function heights(line: Element | undefined) {
	return pointsOf(line).map((point) => point.split(',')[1])
}

function publish(voltage: number) {
	stageReading(voltage)
	flushSync()
}

function historyNote() {
	return screen.getByText(/^Last /).textContent
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('PowerSensor ReadingHistory widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageReading(1000)
	})

	it('renders the Voltage, Current and Power readouts with units', async () => {
		await renderInPane(Subject)

		expect(screen.getByRole('group', { name: 'Voltage' })).toHaveTextContent('1000.0000 V DC')
		expect(screen.getByRole('group', { name: 'Current' })).toHaveTextContent('100.0000 A DC')
		expect(screen.getByRole('group', { name: 'Power' })).toHaveTextContent('2000.0000 W')
	})

	it("shows the query error in the section's error indicator under the Reading history heading", async () => {
		stageQuery(PowerSensorClient, 'getVoltage', { error: new Error('voltage unavailable') })

		await renderInPane(Subject)

		expect(
			screen.getByRole('button', { name: 'Reading history: 1 error, show details' })
		).toBeInTheDocument()
	})

	it('draws a history line for each readout', async () => {
		await renderInPane(Subject)

		expect(lines()).toHaveLength(3)
	})

	it('draws each history line from its own reading', async () => {
		await renderInPane(Subject)

		stageReadings(2000, 100, 1000)
		flushSync()

		expect(lines().map((line) => heights(line))).toEqual([
			['19', '1'],
			['10', '10'],
			['1', '19'],
		])
	})

	it('clears every history when the refresh rate changes', async () => {
		await renderInPane(Subject)
		publish(5)
		expect(sampleCounts()).toEqual([2, 2, 2])

		await userEvent.click(screen.getByRole('combobox'))
		await userEvent.click(await screen.findByRole('option', { name: 'every 5 seconds' }))
		await tick()

		expect(sampleCounts()).toEqual([0, 0, 0])
	})

	it('keeps the history across Pause and Resume', async () => {
		await renderInPane(Subject)
		publish(5)
		expect(sampleCounts()).toEqual([2, 2, 2])

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		await userEvent.click(screen.getByRole('button', { name: 'Resume' }))

		expect(sampleCounts()).toEqual([2, 2, 2])
	})

	it('clears the history for another resource', async () => {
		const { rerender } = await renderInPane(Subject, { resourceName: 'test-power-sensor' })
		publish(5)
		expect(sampleCounts()).toEqual([2, 2, 2])

		await rerender({ resourceName: 'other-power-sensor' })
		await tick()

		expect(sampleCounts()).toEqual([0, 0, 0])
	})

	it('takes one sample of all three on a manual refresh', async () => {
		await renderInPane(Subject)
		expect(sampleCounts()).toEqual([1, 1, 1])
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))
		await tick()

		expect(sampleCounts()).toEqual([2, 2, 2])
	})

	it('changes the note when the refresh rate changes', async () => {
		await renderInPane(Subject)
		expect(historyNote()).toBe('Last 72 s')

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(historyNote()).toBe('Last 72 samples')
	})

	it('draws the poll control after the readings and the history note', async () => {
		await renderInPane(Subject)

		const voltage = screen.getByRole('group', { name: 'Voltage' })
		const note = screen.getByText(/^Last /)
		const pause = screen.getByRole('button', { name: 'Pause' })

		expect(
			voltage.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING,
			'the history note follows the Voltage readout'
		).toBe(Node.DOCUMENT_POSITION_FOLLOWING)

		expect(
			note.compareDocumentPosition(pause) & Node.DOCUMENT_POSITION_FOLLOWING,
			'Pause follows the history note'
		).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
	})

	describe('after a failed read', () => {
		beforeEach(async () => {
			await renderInPane(Subject)
			publish(5)
			stageQuery(PowerSensorClient, 'getVoltage', {
				data: [5, false],
				error: new Error('read failed'),
			})

			flushSync()
		})

		it('reports the failure to the header indicator', () => {
			expect(screen.getByRole('button', { name: /1 error/u })).toBeInTheDocument()
		})

		it('adds no sample', () => {
			expect(sampleCounts()).toEqual([2, 2, 2])
		})

		it('keeps the last reading in the readout', () => {
			expect(screen.getByRole('group', { name: 'Voltage' })).toHaveTextContent('5.0000 V DC')
		})
	})
})

describe('PowerSensor ReadingHistory widget in a 320 px pane', () => {
	beforeEach(() => {
		localStorage.clear()
		stageReading(1000)
	})

	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject)
		stageReadings(-1234567.891234, -1234567.891234, -1234567.891234)
		flushSync()

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})

describe('PowerSensor ReadingHistory widget lines in a 302 px pane', () => {
	const PANE_WIDTH = 302

	function lineStarts() {
		return lines().map((line) => line.closest('svg')?.getBoundingClientRect().left)
	}

	function stageNoReading() {
		stageQuery(PowerSensorClient, 'getVoltage', {})
		stageQuery(PowerSensorClient, 'getCurrent', {})
		stageQuery(PowerSensorClient, 'getPower', {})
	}

	beforeEach(() => {
		localStorage.clear()
		stageNoReading()
	})

	it('starts the three lines at one x', async () => {
		await renderInPane(Subject, { width: PANE_WIDTH })

		stageReadings(12.04, 0.82, 9.9)
		flushSync()

		expect(new Set(lineStarts()).size).toBe(1)
	})

	it('shows 12.0400 V DC whole', async () => {
		await renderInPane(Subject, { width: PANE_WIDTH })

		stageReadings(12.04, 0.82, 9.9)
		flushSync()

		const voltage = screen.getByRole('group', { name: 'Voltage' })
		const value = voltage.firstElementChild
		expect(voltage).toHaveTextContent('12.0400 V DC')
		expect(value?.scrollWidth).toBeLessThanOrEqual(value?.clientWidth ?? 0)
	})

	it('keeps the lines where they are when the first reply arrives', async () => {
		await renderInPane(Subject, { width: PANE_WIDTH })
		const before = lineStarts()

		stageReadings(12.04, 0.82, 9.9)
		flushSync()

		expect(lineStarts()).toEqual(before)
	})
})
