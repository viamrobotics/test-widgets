import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MovementSensorClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../GetCompassHeadingWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-movement-sensor' },
	})

beforeEach(() => {
	localStorage.clear()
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

		const needle = container.querySelector('g:has(circle)')
		expect(needle).toHaveAttribute('transform', 'rotate(123.456 16 16)')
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

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(MovementSensorClient, 'getCompassHeading', {
			error: new Error('compass heading unavailable'),
		})

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetCompassHeading: 1 error, copy to clipboard' })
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
