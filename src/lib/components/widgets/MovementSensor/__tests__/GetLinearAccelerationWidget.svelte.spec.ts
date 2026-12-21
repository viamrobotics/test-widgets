import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MovementSensorClient, Vector3 } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetLinearAccelerationWidget.svelte'
import { stageProperties } from './fixtures/stage-properties'

function renderSubject() {
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-movement-sensor' },
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

beforeEach(() => {
	localStorage.clear()
	stageProperties()
})

describe('MovementSensor GetLinearAcceleration widget', () => {
	it('renders each component rounded to two decimals with the unit', () => {
		stageQuery(MovementSensorClient, 'getLinearAcceleration', {
			data: new Vector3({ x: 1.111, y: 2.222, z: 3.333 }),
		})

		renderSubject()

		expect(screen.getByRole('group', { name: 'X' })).toHaveTextContent('1.11 m/s²')
		expect(screen.getByRole('group', { name: 'Y' })).toHaveTextContent('2.22 m/s²')
		expect(screen.getByRole('group', { name: 'Z' })).toHaveTextContent('3.33 m/s²')
	})

	it('groups the components under the Linear acceleration label', () => {
		stageQuery(MovementSensorClient, 'getLinearAcceleration', {
			data: new Vector3({ x: 1, y: 2, z: 3 }),
		})

		renderSubject()

		const group = screen.getByRole('group', { name: 'Linear acceleration' })
		expect(group).toContainElement(screen.getByRole('group', { name: 'X' }))
	})

	it('polls getLinearAcceleration every second until Pause is pressed', async () => {
		stageQuery(MovementSensorClient, 'getLinearAcceleration', {
			data: new Vector3({ x: 1, y: 2, z: 3 }),
		})

		renderSubject()

		expect(
			queryRequest('getLinearAcceleration').options.refetchInterval,
			'refetchInterval before Pause'
		).toBe(1000)

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(
			queryRequest('getLinearAcceleration').options.refetchInterval,
			'refetchInterval after Pause'
		).toBe(false)
	})

	it('says the sensor does not report linear acceleration when getProperties reports it unsupported', () => {
		stageProperties({ linearAccelerationSupported: false })

		renderSubject()

		expect(
			screen.getByText('This movement sensor does not report linear acceleration.')
		).toBeVisible()
	})

	it.each([
		{ linearAccelerationSupported: true, enabled: true },
		{ linearAccelerationSupported: false, enabled: false },
	])(
		'asks getLinearAcceleration with enabled $enabled when linearAccelerationSupported is $linearAccelerationSupported',
		({ linearAccelerationSupported, enabled }) => {
			stageProperties({ linearAccelerationSupported })

			renderSubject()

			expect(queryRequest('getLinearAcceleration').options.enabled).toBe(enabled)
		}
	)

	it('sends no getLinearAcceleration read while the properties are still loading', () => {
		stageQuery(MovementSensorClient, 'getProperties', {})

		renderSubject()

		expect(queryRequest('getLinearAcceleration').options.enabled).toBe(false)
	})

	it('offers no poll controls for a reading the sensor does not report', () => {
		stageProperties({ linearAccelerationSupported: false })

		renderSubject()

		expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument()
	})

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(MovementSensorClient, 'getLinearAcceleration', {
			error: new Error('reading unavailable'),
		})

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetLinearAcceleration: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/reading unavailable/iu)).toBeInTheDocument()
	})

	it('does not scroll horizontally in a 320 px pane', async () => {
		stageQuery(MovementSensorClient, 'getLinearAcceleration', {
			data: new Vector3({ x: -1111.111, y: 2222.222, z: -3333.333 }),
		})

		const { pane, root } = await renderInPane(Subject)

		expect(screen.getByRole('group', { name: 'Z' })).toHaveTextContent('-3333.33 m/s²')
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
