import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { PowerSensorClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../GetPowerWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-power-sensor' },
	})

describe('PowerSensor GetPower widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('reads power to four decimals in watts', () => {
		stageQuery(PowerSensorClient, 'getPower', { data: 45.67891 })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Power' })).toHaveTextContent('45.6789 W')
	})

	it('reads a dash while the query has failed and no value arrived', () => {
		stageQuery(PowerSensorClient, 'getPower', { error: new Error('unavailable') })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Power' })).toHaveTextContent('-')
	})

	it('polls getPower every second until Pause is pressed', async () => {
		stageQuery(PowerSensorClient, 'getPower', { data: 18.75 })
		renderSubject()

		expect(queryRequest('getPower').options.refetchInterval).toBe(1000)

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getPower').options.refetchInterval).toBe(false)
	})

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(PowerSensorClient, 'getPower', { error: new Error('power unavailable') })

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetPower: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/power unavailable/iu)).toBeInTheDocument()
	})
})

describe('PowerSensor GetPower widget in a 320 px pane', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('does not scroll horizontally', async () => {
		stageQuery(PowerSensorClient, 'getPower', { data: -1234567.891234 })
		const { pane, root } = await renderInPane(Subject)

		expect(screen.getByRole('group', { name: 'Power' })).toBeVisible()
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
