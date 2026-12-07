import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MovementSensorClient, MovementSensorProperties } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetPropertiesWidget.svelte'

const propertyRows: { label: string; only: PropertiesInit }[] = [
	{ label: 'Position', only: { positionSupported: true } },
	{ label: 'Orientation', only: { orientationSupported: true } },
	{ label: 'Compass heading', only: { compassHeadingSupported: true } },
	{ label: 'Linear velocity', only: { linearVelocitySupported: true } },
	{ label: 'Angular velocity', only: { angularVelocitySupported: true } },
	{ label: 'Linear acceleration', only: { linearAccelerationSupported: true } },
]

type PropertiesInit = ConstructorParameters<typeof MovementSensorProperties>[0]

function stageProperties(init: PropertiesInit) {
	stageQuery(MovementSensorClient, 'getProperties', {
		data: new MovementSensorProperties(init),
	})
}

function renderSubject() {
	render(Subject, { props: { partID: 'test-part', resourceName: 'test-movement-sensor' } })
}

function supportedMethods() {
	return within(screen.getByRole('group', { name: 'Supported methods' }))
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('MovementSensor GetProperties widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('polls the properties every second by default', () => {
		renderSubject()

		expect(queryRequest('getProperties').options).toEqual({ refetchInterval: 1000 })
	})

	it('stops polling on Pause', async () => {
		stageProperties({})
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getProperties').options).toEqual({ refetchInterval: false })
	})

	it('refetches its query on Refresh', async () => {
		stageProperties({})
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const { fetches } = queryRequest('getProperties')

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getProperties').fetches).toBe(fetches + 1)
	})

	it('draws one row per method in the board order, each with its label and support', () => {
		stageProperties({
			positionSupported: true,
			orientationSupported: true,
			compassHeadingSupported: true,
			linearVelocitySupported: true,
			angularVelocitySupported: false,
			linearAccelerationSupported: false,
		})

		renderSubject()

		const groups = supportedMethods().getAllByRole('group')
		expect(groups).toHaveLength(6)
		const expected = [
			['Position', 'Supported'],
			['Orientation', 'Supported'],
			['Compass heading', 'Supported'],
			['Linear velocity', 'Supported'],
			['Angular velocity', 'Not supported'],
			['Linear acceleration', 'Not supported'],
		]

		for (const [index, [label, text]] of expected.entries()) {
			expect(groups[index]).toHaveAccessibleName(label)
			expect(groups[index]).toHaveTextContent(text)
		}
	})

	it.each(propertyRows)('reads $label from its own flag alone', ({ label, only }) => {
		stageProperties(only)

		renderSubject()

		const rows = supportedMethods()
		for (const row of propertyRows) {
			expect(rows.getByRole('group', { name: row.label })).toHaveTextContent(
				row.label === label ? 'Supported' : 'Not supported'
			)
		}
	})

	it('reads a dash for every method when the read failed with no properties', () => {
		stageQuery(MovementSensorClient, 'getProperties', {
			error: new Error('properties unavailable'),
		})

		renderSubject()

		const rows = supportedMethods()
		expect(
			propertyRows.map(({ label }) => rows.getByRole('group', { name: label }).textContent?.trim())
		).toEqual(propertyRows.map(() => '-'))
	})

	it("shows the query error in the section's error indicator", () => {
		stageQuery(MovementSensorClient, 'getProperties', {
			error: new Error('properties unavailable'),
		})

		renderSubject()

		expect(
			screen.getByRole('button', { name: 'GetProperties: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})

describe('MovementSensor GetProperties widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		stageProperties({ positionSupported: true, angularVelocitySupported: true })
		const { pane, root } = await renderInPane(Subject)

		expect(screen.getByRole('group', { name: 'Linear acceleration' })).toBeVisible()
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
