import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MovementSensorAccuracy, MovementSensorClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetAccuracyWidget.svelte'

function renderSubject() {
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-movement-sensor' },
	})
}

function stageAccuracy(init: ConstructorParameters<typeof MovementSensorAccuracy>[0]) {
	stageQuery(MovementSensorClient, 'getAccuracy', { data: new MovementSensorAccuracy(init) })
}

function fixReadout() {
	return screen.getByRole('group', { name: 'Fix quality' })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

beforeEach(() => {
	localStorage.clear()
})

describe('MovementSensor GetAccuracy widget', () => {
	it.each([
		[0, 'Invalid'],
		[1, 'GPS'],
		[2, 'DGPS/DGNSS'],
		[4, 'RTK'],
		[5, 'FRTK'],
		[undefined, '-'],
	])('labels fix %s as %s', (fix, label) => {
		stageAccuracy({ positionNmeaGgaFix: fix, accuracy: {} })

		renderSubject()

		expect(fixReadout().textContent?.trim()).toBe(label)
	})

	it.each([
		[1, 'Expect 1-5m accuracy.'],
		[2, 'Expect 1-5m accuracy.'],
		[4, 'Expect 2-50cm accuracy.'],
		[5, 'Expect 2-50cm accuracy.'],
		[0, ''],
		[undefined, ''],
	])('describes fix %s with the hint %j', (fix, hint) => {
		stageAccuracy({ positionNmeaGgaFix: fix, accuracy: {} })

		renderSubject()

		expect(fixReadout()).toHaveAccessibleDescription(hint)
	})

	it.each([
		['HDOP', '1.23'],
		['VDOP', '4.57'],
	])('renders %s rounded to two decimals', (label, value) => {
		stageAccuracy({
			positionNmeaGgaFix: 4,
			positionHdop: 1.234,
			positionVdop: 4.567,
			accuracy: {},
		})

		renderSubject()

		expect(screen.getByRole('group', { name: label })).toHaveTextContent(value)
	})

	it('reads compass error as degrees', () => {
		stageAccuracy({ positionNmeaGgaFix: 4, compassDegreesError: 2.5, accuracy: {} })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Compass error' })).toHaveTextContent('2.50 °')
	})

	it('reads a dash for a missing value', () => {
		stageAccuracy({ positionNmeaGgaFix: 4, accuracy: {} })

		renderSubject()

		expect(screen.getByRole('group', { name: 'HDOP' })).toHaveTextContent('-')
	})

	it('renders one readout per accuracy map key', () => {
		stageAccuracy({ positionNmeaGgaFix: 4, accuracy: { east: 1.5 } })

		renderSubject()

		expect(screen.getByRole('group', { name: 'east' })).toHaveTextContent('1.50')
	})

	it('draws no map readouts for an empty accuracy map', () => {
		stageAccuracy({ positionNmeaGgaFix: 4, accuracy: {} })

		renderSubject()

		const groups = screen.getAllByRole('group')
		const compass = screen.getByRole('group', { name: 'Compass error' })
		expect(groups.at(-1), 'last readout').toBe(compass)
	})

	it('draws the accuracy map keys in order after the fixed readouts', () => {
		stageAccuracy({ positionNmeaGgaFix: 4, accuracy: { east: 1.5, north: 2.5, up: 3.5 } })

		renderSubject()

		const groups = screen.getAllByRole('group')
		const start = groups.indexOf(screen.getByRole('group', { name: 'Compass error' }))
		expect(groups.slice(start + 1)).toEqual([
			screen.getByRole('group', { name: 'east' }),
			screen.getByRole('group', { name: 'north' }),
			screen.getByRole('group', { name: 'up' }),
		])
	})

	it('draws a dash in each fixed row before the first value', () => {
		stageQuery(MovementSensorClient, 'getAccuracy', {})

		renderSubject()

		for (const name of ['Fix quality', 'HDOP', 'VDOP', 'Compass error']) {
			expect(screen.getByRole('group', { name }).textContent?.trim()).toBe('-')
		}
	})

	it('polls getAccuracy every second until Pause is pressed', async () => {
		stageAccuracy({ positionNmeaGgaFix: 4, accuracy: {} })
		renderSubject()

		expect(
			queryRequest('getAccuracy').options.refetchInterval,
			'refetchInterval before Pause'
		).toBe(1000)

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getAccuracy').options.refetchInterval, 'refetchInterval after Pause').toBe(
			false
		)
	})

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(MovementSensorClient, 'getAccuracy', {
			error: new Error('accuracy unavailable'),
		})

		renderSubject()
		await fireEvent.click(
			screen.getByRole('button', { name: 'GetAccuracy: 1 error, show details' })
		)

		expect(screen.getByText(/accuracy unavailable/iu)).toBeInTheDocument()
	})

	it('does not scroll horizontally in a 320 px pane', async () => {
		stageAccuracy({
			positionNmeaGgaFix: 5,
			positionHdop: 1.234,
			positionVdop: 4.567,
			compassDegreesError: 2.5,
			accuracy: { a_long_accuracy_key_name: 1.5 },
		})

		const { pane, root } = await renderInPane(Subject)

		expect(screen.getByRole('group', { name: 'a_long_accuracy_key_name' })).toHaveTextContent(
			'1.50'
		)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
