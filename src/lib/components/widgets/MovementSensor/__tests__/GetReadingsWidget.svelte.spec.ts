import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MovementSensorClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetReadingsWidget.svelte'

const readings = { volts: 12.04, amps: 0.82 }

function renderSubject() {
	render(Subject, { props: { partID: 'test-part', resourceName: 'test-movement-sensor' } })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('MovementSensor GetReadings widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('follows the poll control with its query', async () => {
		stageQuery(MovementSensorClient, 'getReadings', { data: readings })
		renderSubject()

		expect(queryRequest('getReadings').options.refetchInterval).toBe(1000)

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getReadings').options.refetchInterval).toBe(false)
	})

	it('lists the readings by key', () => {
		stageQuery(MovementSensorClient, 'getReadings', { data: readings })

		renderSubject()

		expect(screen.getByRole('group', { name: 'amps' })).toBeInTheDocument()
		expect(screen.getByRole('group', { name: 'volts' })).toBeInTheDocument()
	})

	it('offers Copy JSON once there is data', () => {
		stageQuery(MovementSensorClient, 'getReadings', { data: readings })

		renderSubject()

		expect(screen.getByRole('button', { name: 'Copy JSON' })).toBeInTheDocument()
	})

	it('copies the readings as indented JSON', async () => {
		stageQuery(MovementSensorClient, 'getReadings', { data: readings })
		const writeText = vi.spyOn(globalThis.navigator.clipboard, 'writeText')
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Copy JSON' }))

		expect(writeText).toHaveBeenCalledWith(JSON.stringify(readings, null, 2))
	})

	it('shows a dash and no Copy JSON when the read failed with no readings', () => {
		stageQuery(MovementSensorClient, 'getReadings', { error: new Error('readings unavailable') })
		renderSubject()

		expect(screen.getByRole('group', { name: 'Readings' })).toHaveTextContent('-')
		expect(screen.queryByRole('button', { name: 'Copy JSON' })).not.toBeInTheDocument()
	})

	it("shows the query error in the section's error indicator", () => {
		stageQuery(MovementSensorClient, 'getReadings', { error: new Error('readings unavailable') })

		renderSubject()

		expect(
			screen.getByRole('button', { name: 'GetReadings: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})

describe('MovementSensor GetReadings widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		stageQuery(MovementSensorClient, 'getReadings', { data: readings })
		const { pane, root } = await renderInPane(Subject)

		expect(screen.getByRole('group', { name: 'volts' })).toBeVisible()
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it('draws Copy JSON on the heading row, not on a row of its own', async () => {
		stageQuery(MovementSensorClient, 'getReadings', { data: readings })
		await renderInPane(Subject)

		const heading = screen.getByRole('heading', { name: 'GetReadings' }).getBoundingClientRect()
		const copy = screen.getByRole('button', { name: 'Copy JSON' }).getBoundingClientRect()

		expect(copy.top, 'Copy JSON starts above the heading text bottom').toBeLessThan(heading.bottom)
		expect(copy.left, 'Copy JSON sits to the right of the heading').toBeGreaterThan(heading.right)
	})
})
