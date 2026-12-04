import { fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MovementSensorClient, Orientation } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../GetOrientationWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const without = <T extends object>(value: T, key: keyof T): T => {
	const copy = { ...value }
	Reflect.deleteProperty(copy, key)
	return copy
}

const renderSubject = () =>
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-movement-sensor' },
	})

beforeEach(() => {
	localStorage.clear()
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

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(MovementSensorClient, 'getOrientation', {
			error: new Error('orientation unavailable'),
		})

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetOrientation: 1 error, copy to clipboard' })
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
