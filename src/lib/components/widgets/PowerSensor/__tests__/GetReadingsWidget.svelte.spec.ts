import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { PowerSensorClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetReadingsWidget.svelte'

const readings = { volts: 12.04, amps: 0.82 }

function renderSubject(extra: { startPaused?: boolean } = {}) {
	return render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-power-sensor', ...extra },
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('PowerSensor GetReadings widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('polls getReadings every second until Pause is pressed', async () => {
		stageQuery(PowerSensorClient, 'getReadings', { data: readings })
		renderSubject()

		expect(queryRequest('getReadings').options.refetchInterval).toBe(1000)

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getReadings').options.refetchInterval).toBe(false)
	})

	it('polls nothing with startPaused until Resume is pressed', () => {
		stageQuery(PowerSensorClient, 'getReadings', { data: readings })

		renderSubject({ startPaused: true })

		expect(queryRequest('getReadings').options.refetchInterval).toBe(false)
	})

	it('offers Resume in place of the rate picker with startPaused', () => {
		stageQuery(PowerSensorClient, 'getReadings', { data: readings })

		renderSubject({ startPaused: true })

		expect(screen.getByRole('button', { name: 'Resume' })).toBeVisible()
	})

	it('polls every second once Resume is pressed with startPaused', async () => {
		stageQuery(PowerSensorClient, 'getReadings', { data: readings })
		renderSubject({ startPaused: true })

		await userEvent.click(screen.getByRole('button', { name: 'Resume' }))

		expect(queryRequest('getReadings').options.refetchInterval).toBe(1000)
	})

	it('keeps the rate the reader resumed at over startPaused on the next mount', async () => {
		stageQuery(PowerSensorClient, 'getReadings', { data: readings })
		const { unmount } = renderSubject({ startPaused: true })
		await userEvent.click(screen.getByRole('button', { name: 'Resume' }))
		unmount()

		renderSubject({ startPaused: true })

		expect(queryRequest('getReadings').options.refetchInterval).toBe(1000)
	})

	it('lists the readings by key', () => {
		stageQuery(PowerSensorClient, 'getReadings', { data: readings })

		renderSubject()

		expect(screen.getByRole('group', { name: 'amps' })).toHaveTextContent('0.82')
		expect(screen.getByRole('group', { name: 'volts' })).toHaveTextContent('12.04')
	})

	it('offers Copy JSON once there is data', () => {
		stageQuery(PowerSensorClient, 'getReadings', { data: readings })

		renderSubject()

		expect(screen.getByRole('button', { name: 'Copy JSON' })).toBeInTheDocument()
	})

	it('copies the readings as indented JSON', async () => {
		stageQuery(PowerSensorClient, 'getReadings', { data: readings })
		const writeText = vi.spyOn(globalThis.navigator.clipboard, 'writeText')
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Copy JSON' }))

		expect(writeText).toHaveBeenCalledWith(JSON.stringify(readings, null, 2))
	})

	it('shows a dash and no Copy JSON while the query has failed and no readings arrived', () => {
		stageQuery(PowerSensorClient, 'getReadings', { error: new Error('readings unavailable') })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Readings' })).toHaveTextContent('-')
		expect(screen.queryByRole('button', { name: 'Copy JSON' })).not.toBeInTheDocument()
	})

	it.each([
		{ reply: 'no reply yet', staged: {} },
		{ reply: 'a reply with no readings', staged: { data: {} } },
	])('draws a dash and no Copy JSON with $reply', ({ staged }) => {
		stageQuery(PowerSensorClient, 'getReadings', staged)

		renderSubject()

		expect(screen.getByRole('group', { name: 'Readings' })).toHaveTextContent('-')
		expect(screen.queryByRole('button', { name: 'Copy JSON' })).not.toBeInTheDocument()
	})

	it("shows the query error in the section's error indicator", () => {
		stageQuery(PowerSensorClient, 'getReadings', { error: new Error('readings unavailable') })

		renderSubject()

		expect(
			screen.getByRole('button', { name: 'GetReadings: 1 error, show details' })
		).toBeInTheDocument()
	})
})

describe('PowerSensor GetReadings widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		stageQuery(PowerSensorClient, 'getReadings', { data: readings })
		const { pane, root } = await renderInPane(Subject)

		expect(screen.getByRole('group', { name: 'volts' })).toBeVisible()
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it('draws Copy JSON on the heading row, not on a row of its own', async () => {
		stageQuery(PowerSensorClient, 'getReadings', { data: readings })
		await renderInPane(Subject)

		const heading = screen.getByRole('heading', { name: 'GetReadings' }).getBoundingClientRect()
		const copy = screen.getByRole('button', { name: 'Copy JSON' }).getBoundingClientRect()

		expect(copy.top, 'Copy JSON starts above the heading text bottom').toBeLessThan(heading.bottom)
		expect(copy.left, 'Copy JSON sits to the right of the heading').toBeGreaterThan(heading.right)
	})
})
