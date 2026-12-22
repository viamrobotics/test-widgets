import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { powerSensorApi, PowerSensorClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetBatteryPercentWidget.svelte'

const UNSUPPORTED_TEXT = 'This power sensor does not report a battery percent.'

function stageProperties(isChargingSupported = false) {
	stageQuery(PowerSensorClient, 'getProperties', {
		data: new powerSensorApi.GetPropertiesResponse({
			isBatteryPercentSupported: true,
			isChargingSupported,
		}),
	})
}

function renderSubject() {
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-power-sensor' },
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('PowerSensor GetBatteryPercent widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageProperties()
	})

	it('renders the battery percent rounded to one decimal', () => {
		stageQuery(PowerSensorClient, 'getBatteryPercent', { data: [87.25, true] })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Battery' })).toHaveTextContent('87.3 %')
	})

	it('renders a percent of zero as a value, not a dash', () => {
		stageQuery(PowerSensorClient, 'getBatteryPercent', { data: [0, false] })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Battery' })).toHaveTextContent('0.0 %')
	})

	it('shows a busy loading bar and a dash reading while getBatteryPercent is in flight', () => {
		stageQuery(PowerSensorClient, 'getBatteryPercent', {})

		renderSubject()

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
		const readout = screen.getByRole('group', { name: 'Battery' })
		expect(readout).toHaveTextContent('-')
		expect(readout.closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
	})

	it('reads a dash while the query has failed and no value arrived', () => {
		stageQuery(PowerSensorClient, 'getBatteryPercent', { error: new Error('unavailable') })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Battery' })).toHaveTextContent('-')
	})

	it.each([
		{
			isChargingSupported: true,
			isCharging: true,
			text: '87.3 % charging',
		},
		{
			isChargingSupported: true,
			isCharging: false,
			text: '87.3 % not charging',
		},
		{ isChargingSupported: false, isCharging: true, text: '87.3 %' },
	])(
		'reads "$text" when charging support is $isChargingSupported and charging is $isCharging',
		({ isChargingSupported, isCharging, text }) => {
			stageProperties(isChargingSupported)
			stageQuery(PowerSensorClient, 'getBatteryPercent', { data: [87.25, isCharging] })

			renderSubject()

			expect(
				screen.getByRole('group', { name: 'Battery' }).textContent.replaceAll(/\s+/gu, ' ').trim()
			).toBe(text)
		}
	)

	it('polls getBatteryPercent every second until Pause is pressed', async () => {
		stageQuery(PowerSensorClient, 'getBatteryPercent', { data: [87.25, true] })
		renderSubject()

		expect(queryRequest('getBatteryPercent').options).toMatchObject({
			enabled: true,
			refetchInterval: 1000,
		})

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getBatteryPercent').options).toMatchObject({
			enabled: true,
			refetchInterval: false,
		})
	})

	it('does not fetch getBatteryPercent when the sensor reports no battery percent', () => {
		stageQuery(PowerSensorClient, 'getProperties', {
			data: new powerSensorApi.GetPropertiesResponse({ isBatteryPercentSupported: false }),
		})

		renderSubject()

		expect(queryRequest('getBatteryPercent').options).toMatchObject({ enabled: false })
	})

	it('says so and shows no reading when the sensor reports no battery percent', () => {
		stageQuery(PowerSensorClient, 'getProperties', {
			data: new powerSensorApi.GetPropertiesResponse({ isBatteryPercentSupported: false }),
		})

		renderSubject()

		expect(screen.getByText(UNSUPPORTED_TEXT)).toBeInTheDocument()
		expect(screen.queryByRole('group', { name: 'Battery' })).not.toBeInTheDocument()
	})

	it('reads as unsupported and shows no error when GetProperties fails', () => {
		stageQuery(PowerSensorClient, 'getProperties', { error: new Error('unimplemented') })

		renderSubject()

		expect(screen.getByText(UNSUPPORTED_TEXT)).toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'GetBatteryPercent: No errors' })).toBeInTheDocument()
	})

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(PowerSensorClient, 'getBatteryPercent', {
			error: new Error('battery unavailable'),
		})

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetBatteryPercent: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/battery unavailable/iu)).toBeInTheDocument()
	})
})

describe('PowerSensor GetBatteryPercent widget in a 320 px pane', () => {
	beforeEach(() => {
		localStorage.clear()
		stageProperties(true)
	})

	it('does not scroll horizontally with the longest charging state', async () => {
		stageQuery(PowerSensorClient, 'getBatteryPercent', { data: [100, false] })
		const { pane, root } = await renderInPane(Subject)

		expect(screen.getByRole('group', { name: 'Battery' })).toBeVisible()
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
