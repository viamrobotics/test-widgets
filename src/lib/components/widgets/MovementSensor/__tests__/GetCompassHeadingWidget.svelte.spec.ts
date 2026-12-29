import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MovementSensorClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetCompassHeadingWidget.svelte'
import { stageProperties } from './fixtures/stage-properties'

function renderSubject() {
	return render(InWidgetsProvider, {
		props: {
			component: Subject,
			props: { partID: 'test-part', resourceName: 'test-movement-sensor' },
		},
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

describe('MovementSensor GetCompassHeading widget', () => {
	it('reads the heading rounded to two decimals in degrees', () => {
		stageQuery(MovementSensorClient, 'getCompassHeading', { data: 123.456 })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Heading' })).toHaveTextContent('123.46 °')
	})

	it('rotates the compass needle to the heading', () => {
		stageQuery(MovementSensorClient, 'getCompassHeading', { data: 123.456 })

		const { container } = renderSubject()

		const needle = container.querySelector('svg[aria-hidden="true"] path[transform]')
		expect(needle).toHaveAttribute('transform', 'rotate(123.456 12 12)')
	})

	it('keeps the row height when the arrow arrives', async () => {
		stageQuery(MovementSensorClient, 'getCompassHeading', {})
		const { root } = await renderInPane(Subject)
		const before = root.getBoundingClientRect().height

		stageQuery(MovementSensorClient, 'getCompassHeading', { data: 90 })
		await tick()

		expect(root.querySelector('path[transform]'), 'the arrow').not.toBeNull()
		expect(root.getBoundingClientRect().height).toBe(before)
	})

	it('polls getCompassHeading every second until Pause is pressed', async () => {
		stageQuery(MovementSensorClient, 'getCompassHeading', { data: 123.456 })
		renderSubject()

		expect(
			queryRequest('getCompassHeading').options.refetchInterval,
			'refetchInterval before Pause'
		).toBe(1000)

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(
			queryRequest('getCompassHeading').options.refetchInterval,
			'refetchInterval after Pause'
		).toBe(false)
	})

	it('draws a dash in each row before the first value', () => {
		stageQuery(MovementSensorClient, 'getCompassHeading', {})

		renderSubject()

		for (const name of ['Heading']) {
			expect(screen.getByRole('group', { name }).textContent?.trim()).toBe('-')
		}
	})

	it('says the sensor does not report compass heading when getProperties reports it unsupported', () => {
		stageProperties({ compassHeadingSupported: false })

		renderSubject()

		expect(screen.getByText('This movement sensor does not report compass heading.')).toBeVisible()
	})

	it.each([
		{ compassHeadingSupported: true, enabled: true },
		{ compassHeadingSupported: false, enabled: false },
	])(
		'asks getCompassHeading with enabled $enabled when compassHeadingSupported is $compassHeadingSupported',
		({ compassHeadingSupported, enabled }) => {
			stageProperties({ compassHeadingSupported })

			renderSubject()

			expect(queryRequest('getCompassHeading').options.enabled).toBe(enabled)
		}
	)

	it('sends no getCompassHeading read while the properties are still loading', () => {
		stageQuery(MovementSensorClient, 'getProperties', {})

		renderSubject()

		expect(queryRequest('getCompassHeading').options.enabled).toBe(false)
	})

	it('offers no poll controls for a reading the sensor does not report', () => {
		stageProperties({ compassHeadingSupported: false })

		renderSubject()

		expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument()
	})

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(MovementSensorClient, 'getCompassHeading', {
			error: new Error('compass heading unavailable'),
		})

		renderSubject()
		await fireEvent.click(
			screen.getByRole('button', { name: 'GetCompassHeading: 1 error, show details' })
		)

		expect(screen.getByText(/compass heading unavailable/iu)).toBeInTheDocument()
	})

	it('does not scroll horizontally in a 320 px pane', async () => {
		stageQuery(MovementSensorClient, 'getCompassHeading', { data: 359.987_65 })
		const { pane, root } = await renderInPane(Subject)

		expect(screen.getByRole('group', { name: 'Heading' })).toHaveTextContent('359.99 °')
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
