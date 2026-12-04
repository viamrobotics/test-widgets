import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { PowerSensorClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../GetCurrentWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-power-sensor' },
	})

describe('PowerSensor GetCurrent widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('labels an AC reading', () => {
		stageQuery(PowerSensorClient, 'getCurrent', { data: [1.23456, true] })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Current' })).toHaveTextContent('1.2346 A AC')
	})

	it('labels a DC reading', () => {
		stageQuery(PowerSensorClient, 'getCurrent', { data: [1.23456, false] })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Current' })).toHaveTextContent('1.2346 A DC')
	})

	it('reads a dash while the query has failed and no value arrived', () => {
		stageQuery(PowerSensorClient, 'getCurrent', { error: new Error('unavailable') })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Current' })).toHaveTextContent('-')
	})

	it('polls getCurrent every second until Pause is pressed', async () => {
		stageQuery(PowerSensorClient, 'getCurrent', { data: [1.23456, true] })
		renderSubject()

		expect(queryRequest('getCurrent').options.refetchInterval).toBe(1000)

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getCurrent').options.refetchInterval).toBe(false)
	})

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(PowerSensorClient, 'getCurrent', { error: new Error('current unavailable') })

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetCurrent: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/current unavailable/iu)).toBeInTheDocument()
	})
})

describe('PowerSensor GetCurrent widget in a 320 px pane', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('does not scroll horizontally', async () => {
		stageQuery(PowerSensorClient, 'getCurrent', { data: [-1234567.891234, false] })
		const { pane, root } = await renderInPane(Subject)

		expect(screen.getByRole('group', { name: 'Current' })).toBeVisible()
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
