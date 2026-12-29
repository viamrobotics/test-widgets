import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MovementSensorClient, MovementSensorPosition } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetPositionWidget.svelte'
import { stageProperties } from './fixtures/stage-properties'

function renderSubject() {
	render(InWidgetsProvider, {
		props: {
			component: Subject,
			props: { partID: 'test-part', resourceName: 'test-movement-sensor' },
		},
	})
}

function stagePosition(init: ConstructorParameters<typeof MovementSensorPosition>[0]) {
	stageQuery(MovementSensorClient, 'getPosition', { data: new MovementSensorPosition(init) })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

beforeEach(() => {
	localStorage.clear()
	stageProperties()
})

describe('MovementSensor GetPosition widget', () => {
	it('reads latitude and longitude as degrees to six decimals and altitude as meters to two', () => {
		stagePosition({
			coordinate: { latitude: 40.123_456_7, longitude: -73.654_321_9 },
			altitudeM: 12.5,
		})

		renderSubject()

		expect(screen.getByRole('group', { name: 'Latitude' })).toHaveTextContent('40.123457 °')
		expect(screen.getByRole('group', { name: 'Longitude' })).toHaveTextContent('-73.654322 °')
		expect(screen.getByRole('group', { name: 'Altitude' })).toHaveTextContent('12.50 m')
	})

	it.each(['Latitude', 'Longitude'])(
		'reads a dash for the %s when there is no coordinate',
		(name) => {
			stagePosition({ altitudeM: 3 })

			renderSubject()

			expect(screen.getByRole('group', { name }).textContent?.trim()).toBe('-')
			expect(screen.getByRole('group', { name: 'Altitude' })).toHaveTextContent('3.00 m')
		}
	)

	it('follows the poll control with its query', async () => {
		stagePosition({ altitudeM: 3 })
		renderSubject()

		expect(queryRequest('getPosition').options.refetchInterval).toBe(1000)

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getPosition').options.refetchInterval).toBe(false)
	})

	it('draws a dash in each row before the first value', () => {
		stageQuery(MovementSensorClient, 'getPosition', {})

		renderSubject()

		for (const name of ['Latitude', 'Longitude', 'Altitude']) {
			expect(screen.getByRole('group', { name }).textContent?.trim()).toBe('-')
		}
	})

	it('says the sensor does not report position when getProperties reports it unsupported', () => {
		stageProperties({ positionSupported: false })

		renderSubject()

		expect(screen.getByText('This movement sensor does not report position.')).toBeVisible()
	})

	it.each([
		{ positionSupported: true, enabled: true },
		{ positionSupported: false, enabled: false },
	])(
		'asks getPosition with enabled $enabled when positionSupported is $positionSupported',
		({ positionSupported, enabled }) => {
			stageProperties({ positionSupported })

			renderSubject()

			expect(queryRequest('getPosition').options.enabled).toBe(enabled)
		}
	)

	it('sends no getPosition read while the properties are still loading', () => {
		stageQuery(MovementSensorClient, 'getProperties', {})

		renderSubject()

		expect(queryRequest('getPosition').options.enabled).toBe(false)
	})

	it('offers no poll controls for a reading the sensor does not report', () => {
		stageProperties({ positionSupported: false })

		renderSubject()

		expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument()
	})

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(MovementSensorClient, 'getPosition', { error: new Error('position unavailable') })

		renderSubject()
		await fireEvent.click(
			screen.getByRole('button', { name: 'GetPosition: 1 error, show details' })
		)

		expect(screen.getByText(/position unavailable/iu)).toBeInTheDocument()
	})
})

describe('MovementSensor GetPosition widget in a 320 px pane', () => {
	it('does not scroll horizontally with the widest position', async () => {
		stagePosition({
			coordinate: { latitude: -88.888_888_8, longitude: -179.123_456_7 },
			altitudeM: -12_345.5,
		})

		const { pane, root } = await renderInPane(Subject)

		expect(screen.getByRole('group', { name: 'Longitude' })).toHaveTextContent('-179.123457 °')
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
