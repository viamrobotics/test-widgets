import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MovementSensorClient, Vector3 } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetLinearVelocityWidget.svelte'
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

describe('MovementSensor GetLinearVelocity widget', () => {
	it('renders each component rounded to two decimals under a label with the unit', () => {
		stageQuery(MovementSensorClient, 'getLinearVelocity', {
			data: new Vector3({ x: 1.111, y: 2.222, z: 3.333 }),
		})

		renderSubject()

		expect(screen.getByRole('group', { name: 'X' })).toHaveTextContent('1.11')
		expect(screen.getByRole('group', { name: 'Y' })).toHaveTextContent('2.22')
		expect(screen.getByRole('group', { name: 'Z' })).toHaveTextContent('3.33')
	})

	it('groups the components under the Linear velocity label', () => {
		stageQuery(MovementSensorClient, 'getLinearVelocity', {
			data: new Vector3({ x: 1, y: 2, z: 3 }),
		})

		renderSubject()

		const group = screen.getByRole('group', { name: 'Linear velocity (m/s)' })
		expect(group).toContainElement(screen.getByRole('group', { name: 'X' }))
	})

	it('draws a dash in each of the three cells before the first value', () => {
		stageQuery(MovementSensorClient, 'getLinearVelocity', {})

		renderSubject()

		for (const name of ['X', 'Y', 'Z']) {
			expect(screen.getByRole('group', { name })).toHaveTextContent('-')
		}
	})

	it('polls getLinearVelocity every second until Pause is pressed', async () => {
		stageQuery(MovementSensorClient, 'getLinearVelocity', {
			data: new Vector3({ x: 1, y: 2, z: 3 }),
		})

		renderSubject()

		expect(
			queryRequest('getLinearVelocity').options.refetchInterval,
			'refetchInterval before Pause'
		).toBe(1000)

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(
			queryRequest('getLinearVelocity').options.refetchInterval,
			'refetchInterval after Pause'
		).toBe(false)
	})

	it('says the sensor does not report linear velocity when getProperties reports it unsupported', () => {
		stageProperties({ linearVelocitySupported: false })

		renderSubject()

		expect(screen.getByText('This movement sensor does not report linear velocity.')).toBeVisible()
	})

	it.each([
		{ linearVelocitySupported: true, enabled: true },
		{ linearVelocitySupported: false, enabled: false },
	])(
		'asks getLinearVelocity with enabled $enabled when linearVelocitySupported is $linearVelocitySupported',
		({ linearVelocitySupported, enabled }) => {
			stageProperties({ linearVelocitySupported })

			renderSubject()

			expect(queryRequest('getLinearVelocity').options.enabled).toBe(enabled)
		}
	)

	it('sends no getLinearVelocity read while the properties are still loading', () => {
		stageQuery(MovementSensorClient, 'getProperties', {})

		renderSubject()

		expect(queryRequest('getLinearVelocity').options.enabled).toBe(false)
	})

	it('offers no poll controls for a reading the sensor does not report', () => {
		stageProperties({ linearVelocitySupported: false })

		renderSubject()

		expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument()
	})

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(MovementSensorClient, 'getLinearVelocity', {
			error: new Error('reading unavailable'),
		})

		renderSubject()
		await fireEvent.click(
			screen.getByRole('button', { name: 'GetLinearVelocity: 1 error, show details' })
		)

		expect(screen.getByText(/reading unavailable/iu)).toBeInTheDocument()
	})

	it('does not scroll horizontally in a 320 px pane', async () => {
		stageQuery(MovementSensorClient, 'getLinearVelocity', {
			data: new Vector3({ x: -1111.111, y: 2222.222, z: -3333.333 }),
		})

		const { pane, root } = await renderInPane(Subject)

		expect(screen.getByRole('group', { name: 'Z' })).toHaveTextContent('-3333.33')
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
