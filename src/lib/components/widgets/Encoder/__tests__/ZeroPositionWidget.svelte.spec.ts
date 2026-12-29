import { fireEvent, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { EncoderClient, EncoderPositionType, EncoderProperties } from '@viamrobotics/sdk'
import { isWholeOnRowOf } from '#lib/components/__tests__/fixtures/is-whole-on-row-of.js'
import { statusLine, statusText } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
	queryRequests,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'

import type { EncoderPositionReading } from '../encoder-position-type'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../ZeroPositionWidget.svelte'
import { resetButton } from './fixtures/encoder-buttons'
import { supports } from './fixtures/encoder-properties'

const CONTAINER_FLOOR_PX = 672
const SAME_ROW_TOLERANCE_PX = 4

interface ReadoutRow {
	name: string
	properties: EncoderProperties
	position: EncoderPositionReading
	readouts: [label: string, value: string][]
	requested: EncoderPositionType[][]
}

function stageBothSupported() {
	stageQuery(EncoderClient, 'getProperties', { data: supports(true, true) })
	stageQuery(EncoderClient, 'getPosition', {
		data: [128.43, EncoderPositionType.ANGLE_DEGREES],
	})
}

function readoutText(label: string) {
	return screen.getByRole('group', { name: label }).textContent.replaceAll(/\s+/gu, ' ').trim()
}

function confirmButton() {
	return screen.getByRole('button', { name: 'Confirm zero' })
}

function positionRequests() {
	return queryRequests().filter(({ method }) => method === 'getPosition')
}

function centerOf(element: Element) {
	const rect = element.getBoundingClientRect()
	return rect.top + rect.height / 2
}

async function arm() {
	await renderInPane(Subject)
	await fireEvent.click(resetButton())
}

async function startReset() {
	await arm()
	await fireEvent.click(confirmButton())
}

async function failReset() {
	await startReset()
	await mutationCall('resetPosition').reject(new Error('encoder is not running'))
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Encoder ZeroPosition widget', () => {
	beforeEach(() => {
		stageBothSupported()
		localStorage.clear()
	})

	it.each<ReadoutRow>([
		{
			name: 'both types',
			properties: supports(true, true),
			position: [128.43, EncoderPositionType.ANGLE_DEGREES],
			readouts: [
				['Angle', '128.4 °'],
				['Ticks', '128.4 °'],
			],
			requested: [[EncoderPositionType.ANGLE_DEGREES], [EncoderPositionType.TICKS_COUNT]],
		},
		{
			name: 'only ticks',
			properties: supports(false, true),
			position: [2568, EncoderPositionType.TICKS_COUNT],
			readouts: [['Position', '2568.00 ticks']],
			requested: [[EncoderPositionType.TICKS_COUNT]],
		},
		{
			name: 'only angles',
			properties: supports(true, false),
			position: [128.43, EncoderPositionType.ANGLE_DEGREES],
			readouts: [['Position', '128.4 °']],
			requested: [[EncoderPositionType.ANGLE_DEGREES]],
		},
	])(
		'draws the readouts for an encoder with $name',
		async ({ properties, position, readouts, requested }) => {
			stageQuery(EncoderClient, 'getProperties', { data: properties })
			stageQuery(EncoderClient, 'getPosition', { data: position })

			await renderInPane(Subject)

			expect(readouts.map(([label]) => [label, readoutText(label)])).toEqual(readouts)
			expect(screen.getAllByRole('group'), 'readouts drawn').toHaveLength(readouts.length)
			expect(
				positionRequests()
					.filter(({ options }) => options.enabled === true)
					.map(({ args }) => args)
			).toEqual(requested)
		}
	)

	it('draws a dash in each readout while no position has arrived', async () => {
		stageQuery(EncoderClient, 'getPosition', {})

		await renderInPane(Subject)

		expect([readoutText('Angle'), readoutText('Ticks')]).toEqual(['-', '-'])
	})

	it('draws one empty Position readout and reads no position when neither type is supported', async () => {
		stageQuery(EncoderClient, 'getProperties', { data: supports(false, false) })

		await renderInPane(Subject)

		expect(readoutText('Position')).toBe('-')
		expect(positionRequests().map(({ fetches }) => fetches)).toEqual([0, 0])
	})

	it('sends one ResetPosition with no arguments when Confirm zero is pressed', async () => {
		await startReset()

		expect(mutationCall('resetPosition').args).toEqual([])
		expect(mutationCalls()).toHaveLength(1)
	})

	it('reads each supported position again after a reset settles', async () => {
		await startReset()
		const fetchesBefore = positionRequests().map(({ fetches }) => fetches)

		await mutationCall('resetPosition').resolve()

		await expect
			.poll(() => positionRequests().map(({ fetches }) => fetches))
			.toEqual(fetchesBefore.map((fetches) => fetches + 1))
	})

	it('issues no position read after a failed reset', async () => {
		await startReset()
		const fetchesBefore = positionRequests().map(({ fetches }) => fetches)

		await mutationCall('resetPosition').reject(new Error('encoder is not running'))
		await expect.poll(statusText).toBe('Set as zero failed')
		expect(statusLine()).toHaveClass('text-danger-dark')

		expect(positionRequests().map(({ fetches }) => fetches)).toEqual(fetchesBefore)
	})

	it('names the reset in the status line while it is in flight', async () => {
		await startReset()

		expect(statusText()).toBe('Setting zero')
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it('clears the status line when the reset succeeds', async () => {
		await startReset()

		await mutationCall('resetPosition').resolve()

		await expect.poll(statusText).toBe('')
	})

	it('reports a failed reset in the header indicator', async () => {
		await failReset()

		expect(
			screen.getByRole('button', { name: 'Set zero position: 1 error, show details' })
		).toBeInTheDocument()
	})

	it('reads Set as zero failed in the status line after a failed reset', async () => {
		await failReset()

		await expect.poll(statusText).toBe('Set as zero failed')
	})

	it('frees the reset button after a failed reset', async () => {
		await failReset()

		await expect.poll(statusText).toBe('Set as zero failed')
		expect(resetButton()).toBeEnabled()
	})

	it('polls each supported position at the stored rate and stops when Pause is pressed', async () => {
		vi.useFakeTimers()
		onTestFinished(() => {
			vi.useRealTimers()
		})

		await renderInPane(Subject)

		vi.advanceTimersByTime(3000)
		expect(
			new Set(positionRequests().map(({ fetches }) => fetches)),
			'fetches while polling'
		).toEqual(new Set([4]))

		await fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
		vi.advanceTimersByTime(3000)

		expect(
			new Set(positionRequests().map(({ fetches }) => fetches)),
			'fetches after Pause'
		).toEqual(new Set([4]))
	})

	it('refetches the properties and the supported position when Refresh is pressed while paused', async () => {
		stageQuery(EncoderClient, 'getProperties', { data: supports(false, true) })
		await renderInPane(Subject)
		await fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
		function fetchesOf() {
			return [
				queryRequests().find(({ method }) => method === 'getProperties')?.fetches,
				positionRequests().find(({ args }) => args?.[0] === EncoderPositionType.TICKS_COUNT)
					?.fetches,
			]
		}

		const fetchesBefore = fetchesOf()

		await fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(fetchesOf()).toEqual(fetchesBefore.map((fetches) => (fetches ?? 0) + 1))
	})

	it('retries a failed properties read when Refresh is pressed', async () => {
		stageQuery(EncoderClient, 'getProperties', { error: new Error('unimplemented') })
		await renderInPane(Subject)
		await fireEvent.click(screen.getByRole('button', { name: 'Pause' }))

		await fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequests().find(({ method }) => method === 'getProperties')?.fetches).toBe(2)
	})

	it('keeps the poll rate the person picked when the widget mounts again', async () => {
		const { unmount } = await renderInPane(Subject)
		await userEvent.click(screen.getByRole('combobox', { name: 'Updates' }))
		await userEvent.click(await screen.findByRole('option', { name: 'every 5 seconds' }))
		unmount()

		await renderInPane(Subject)

		expect(screen.getByRole('combobox', { name: 'Updates' })).toHaveTextContent('every 5 seconds')
	})

	it('draws the poll control last, below the status line', async () => {
		await renderInPane(Subject)

		const statusLine = screen.getByTestId('status-line')
		const pause = screen.getByRole('button', { name: 'Pause' })

		expect(
			statusLine.compareDocumentPosition(pause) & Node.DOCUMENT_POSITION_FOLLOWING,
			'Pause follows the status line'
		).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
	})

	it('does not scroll horizontally in a 320 px pane with the reset armed', async () => {
		const { pane, root } = await renderInPane(Subject)
		await fireEvent.click(resetButton())
		await screen.findByRole('button', { name: 'Cancel' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})

describe('Encoder ZeroPosition widget in an 800 px pane', () => {
	beforeEach(() => {
		stageBothSupported()
		localStorage.clear()
	})

	it('lays the armed reset in the readout row', async () => {
		const width = CONTAINER_FLOOR_PX + 128
		await renderInPane(Subject, { width })
		await fireEvent.click(resetButton())
		const cancel = await screen.findByRole('button', { name: 'Cancel' })

		await expect
			.poll(
				() => Math.abs(centerOf(cancel) - centerOf(screen.getByRole('group', { name: 'Angle' }))),
				{ message: 'Cancel shares the Angle row within the sub-pixel tolerance' }
			)
			.toBeLessThan(SAME_ROW_TOLERANCE_PX)
	})

	it('does not scroll horizontally with the reset armed', async () => {
		const { pane, root } = await renderInPane(Subject, { width: CONTAINER_FLOOR_PX + 128 })
		await fireEvent.click(resetButton())
		await screen.findByRole('button', { name: 'Cancel' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})

describe.each([{ width: 302 }, { width: CONTAINER_FLOOR_PX }])(
	'Encoder ZeroPosition status line in a $width px pane',
	({ width }) => {
		beforeEach(() => {
			stageBothSupported()
			localStorage.clear()
		})

		async function armInPane() {
			await renderInPane(Subject, { width })
			await fireEvent.click(resetButton())
		}

		it('shows the armed text whole on the row of its buttons', async () => {
			await armInPane()
			const cancel = await screen.findByRole('button', { name: 'Cancel' })

			expect(isWholeOnRowOf(statusLine(), cancel)).toBe(true)
		})

		it('shows the text in flight whole on the row of its button', async () => {
			await armInPane()

			await fireEvent.click(confirmButton())

			expect(statusText()).toBe('Setting zero')
			expect(isWholeOnRowOf(statusLine(), resetButton())).toBe(true)
		})

		it('shows a failure whole on the row of its button', async () => {
			await armInPane()
			await fireEvent.click(confirmButton())

			await mutationCall('resetPosition').reject(new Error('encoder is not running'))

			await expect.poll(statusText).toBe('Set as zero failed')
			expect(isWholeOnRowOf(statusLine(), resetButton())).toBe(true)
		})
	}
)

describe('Encoder ZeroPosition widget arming in a 320 px pane', () => {
	beforeEach(() => {
		stageBothSupported()
		localStorage.clear()
	})

	it('moves nothing above the button row', async () => {
		await renderInPane(Subject)
		function topsAbove() {
			return ['Angle', 'Ticks'].map(
				(name) => screen.getByRole('group', { name }).getBoundingClientRect().top
			)
		}

		const before = topsAbove()

		await fireEvent.click(resetButton())
		await screen.findByRole('button', { name: 'Cancel' })

		expect(topsAbove()).toEqual(before)
	})
})
