import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MachineConnectionEvent, SensorClient } from '@viamrobotics/sdk'
import { renderInPane } from '#lib/components/__tests__/fixtures/render-in-pane.js'
import {
	queryRequest,
	stageConnectionStatus,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetReadingsWidget.svelte'

const readings = { temperature_c: 21.6, firmware: 'v2.4.1' }

function renderSubject() {
	render(Subject, { props: { partID: 'test-part', resourceName: 'test-sensor' } })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

beforeEach(() => {
	stageQuery(SensorClient, 'getReadings', { data: readings })
	localStorage.clear()
})

describe('Sensor.GetReadings', () => {
	it('renders each reading as a group named by its key, with its value', () => {
		renderSubject()

		expect(screen.getByRole('group', { name: 'temperature_c' })).toHaveTextContent('21.6')
		expect(screen.getByRole('group', { name: 'firmware' })).toBeInTheDocument()
	})

	it('reads the poll rate stored under sensor/getReadings', () => {
		localStorage.setItem('control-card-refresh/test-part/test-sensor/sensor/getReadings', '5000')

		renderSubject()

		expect(queryRequest('getReadings').options.refetchInterval).toBe(5000)
	})

	it('draws the poll control after the readings', () => {
		renderSubject()

		const lastReading = screen.getByRole('group', { name: 'firmware' })
		const pause = screen.getByRole('button', { name: 'Pause' })

		expect(
			lastReading.compareDocumentPosition(pause) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy()
	})

	it('polls once a second by default', () => {
		renderSubject()

		expect(queryRequest('getReadings').options.refetchInterval).toBe(1000)
	})

	it('stops polling after Pause', async () => {
		const user = userEvent.setup()
		renderSubject()

		await user.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getReadings').options.refetchInterval).toBe(false)
	})

	it('refetches the readings when Refresh is pressed while paused', async () => {
		const user = userEvent.setup()
		renderSubject()
		await user.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesBeforeRefresh = queryRequest('getReadings').fetches

		await user.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getReadings').fetches).toBe(fetchesBeforeRefresh + 1)
	})

	it('draws exactly one Copy JSON button when there is data', () => {
		renderSubject()

		expect(screen.getAllByRole('button', { name: 'Copy JSON' })).toHaveLength(1)
	})

	it('draws Copy JSON on the heading row, not on a row of its own', async () => {
		await renderInPane(Subject)

		const heading = screen.getByRole('heading', { name: 'GetReadings' }).getBoundingClientRect()
		const copy = screen.getByRole('button', { name: 'Copy JSON' }).getBoundingClientRect()

		expect(copy.top, 'Copy JSON starts above the heading text bottom').toBeLessThan(heading.bottom)
		expect(copy.left, 'Copy JSON sits to the right of the heading').toBeGreaterThan(heading.right)
	})

	it.each([
		{ reply: 'no reply yet', staged: {} },
		{ reply: 'a reply with no readings', staged: { data: {} } },
	])('draws a dash and no Copy JSON with $reply', ({ staged }) => {
		stageQuery(SensorClient, 'getReadings', staged)

		renderSubject()

		expect(screen.getByRole('group', { name: 'Readings' })).toHaveTextContent('-')
		expect(screen.queryByRole('button', { name: 'Copy JSON' })).not.toBeInTheDocument()
	})

	it('copies the readings as pretty-printed JSON from its Copy JSON button', async () => {
		const writeText = vi.spyOn(globalThis.navigator.clipboard, 'writeText')
		writeText.mockResolvedValue()
		const user = userEvent.setup()
		renderSubject()

		await user.click(screen.getByRole('button', { name: 'Copy JSON' }))

		expect(writeText).toHaveBeenCalledExactlyOnceWith(JSON.stringify(readings, null, 2))
	})

	it('says the machine is offline while disconnected', () => {
		stageConnectionStatus(MachineConnectionEvent.DISCONNECTED)

		renderSubject()

		expect(screen.getByText('This machine is offline')).toBeInTheDocument()
		expect(screen.queryByRole('group', { name: 'firmware' })).not.toBeInTheDocument()
	})

	it('shows a loading bar while the readings are in flight', () => {
		stageQuery(SensorClient, 'getReadings', {})

		renderSubject()

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
	})

	it('names GetReadings in the error indicator when the read fails', () => {
		stageQuery(SensorClient, 'getReadings', { error: new Error('sensor offline') })

		renderSubject()

		expect(
			screen.getByRole('button', { name: 'GetReadings: 1 error, show details' })
		).toBeInTheDocument()
	})
})
