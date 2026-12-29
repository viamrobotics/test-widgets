import { fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MovementSensorClient, Orientation } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetOrientationWidget.svelte'
import { stageProperties } from './fixtures/stage-properties'
import { without } from './fixtures/without-key'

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

describe('MovementSensor GetOrientation widget', () => {
	it('renders each component rounded to two decimals in its own readout', () => {
		stageQuery(MovementSensorClient, 'getOrientation', {
			data: new Orientation({ oX: 1.111, oY: 2.222, oZ: 3.333, theta: 45.678 }),
		})

		renderSubject()

		expect(screen.getByRole('group', { name: 'OX' })).toHaveTextContent('1.11')
		expect(screen.getByRole('group', { name: 'OY' })).toHaveTextContent('2.22')
		expect(screen.getByRole('group', { name: 'OZ' })).toHaveTextContent('3.33')
		expect(screen.getByRole('group', { name: 'θ' })).toHaveTextContent('45.68 °')
	})

	it('puts degrees on theta alone', () => {
		stageQuery(MovementSensorClient, 'getOrientation', {
			data: new Orientation({ oX: 1, oY: 2, oZ: 3, theta: 4 }),
		})

		renderSubject()

		expect(screen.getByRole('group', { name: 'θ' })).toHaveTextContent('4.00 °')
		expect(screen.getByRole('group', { name: 'OX' })).not.toHaveTextContent('°')
	})

	it('reads a missing oX as a dash', () => {
		stageQuery(MovementSensorClient, 'getOrientation', {
			data: without(new Orientation({ oX: 1, oY: 2, oZ: 3, theta: 4 }), 'oX'),
		})

		renderSubject()

		expect(screen.getByRole('group', { name: 'OX' })).toHaveTextContent('-')
		expect(screen.getByRole('group', { name: 'OY' })).toHaveTextContent('2.00')
	})

	it('reads a missing theta as a dash', () => {
		stageQuery(MovementSensorClient, 'getOrientation', {
			data: without(new Orientation({ oX: 1, oY: 2, oZ: 3, theta: 4 }), 'theta'),
		})

		renderSubject()

		expect(within(screen.getByRole('group', { name: 'θ' })).getByText('-')).toBeInTheDocument()
	})

	it('polls getOrientation every second until Pause is pressed', async () => {
		stageQuery(MovementSensorClient, 'getOrientation', {
			data: new Orientation({ oX: 1.111, oY: 2.222, oZ: 3.333, theta: 45.678 }),
		})

		renderSubject()

		expect(
			queryRequest('getOrientation').options.refetchInterval,
			'refetchInterval before Pause'
		).toBe(1000)

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(
			queryRequest('getOrientation').options.refetchInterval,
			'refetchInterval after Pause'
		).toBe(false)
	})

	it('draws a dash in each row before the first value', () => {
		stageQuery(MovementSensorClient, 'getOrientation', {})

		renderSubject()

		for (const name of ['OX', 'OY', 'OZ', 'θ']) {
			expect(screen.getByRole('group', { name }).textContent?.trim()).toBe('-')
		}
	})

	it('says the sensor does not report orientation when getProperties reports it unsupported', () => {
		stageProperties({ orientationSupported: false })

		renderSubject()

		expect(screen.getByText('This movement sensor does not report orientation.')).toBeVisible()
	})

	it.each([
		{ orientationSupported: true, enabled: true },
		{ orientationSupported: false, enabled: false },
	])(
		'asks getOrientation with enabled $enabled when orientationSupported is $orientationSupported',
		({ orientationSupported, enabled }) => {
			stageProperties({ orientationSupported })

			renderSubject()

			expect(queryRequest('getOrientation').options.enabled).toBe(enabled)
		}
	)

	it('sends no getOrientation read while the properties are still loading', () => {
		stageQuery(MovementSensorClient, 'getProperties', {})

		renderSubject()

		expect(queryRequest('getOrientation').options.enabled).toBe(false)
	})

	it('offers no poll controls for a reading the sensor does not report', () => {
		stageProperties({ orientationSupported: false })

		renderSubject()

		expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument()
	})

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(MovementSensorClient, 'getOrientation', {
			error: new Error('orientation unavailable'),
		})

		renderSubject()
		await fireEvent.click(
			screen.getByRole('button', { name: 'GetOrientation: 1 error, show details' })
		)

		expect(screen.getByText(/orientation unavailable/iu)).toBeInTheDocument()
	})

	it('does not scroll horizontally in a 320 px pane', async () => {
		stageQuery(MovementSensorClient, 'getOrientation', {
			data: new Orientation({ oX: -1.111, oY: 2.222, oZ: -3.333, theta: 359.678 }),
		})

		const { pane, root } = await renderInPane(Subject)

		expect(screen.getByRole('group', { name: 'θ' })).toHaveTextContent('359.68 °')
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
