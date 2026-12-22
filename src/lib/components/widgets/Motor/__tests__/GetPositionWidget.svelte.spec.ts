import { fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MotorClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetPositionWidget.svelte'

const UNSUPPORTED_MESSAGE = 'This motor does not report its position.'

function renderSubject() {
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-motor' },
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Motor GetPosition widget', () => {
	beforeEach(() => {
		stageQuery(MotorClient, 'getProperties', { data: { positionReporting: true } })
		localStorage.clear()
	})

	it('renders the GetPosition section heading', () => {
		renderSubject()

		expect(screen.getByRole('heading', { name: 'GetPosition' })).toBeInTheDocument()
	})

	it.each([
		{ position: 12.5, text: '12.5000' },
		{ position: 0, text: '0.0000' },
		{ position: -12.5, text: '-12.5000' },
	])('shows $position as $text with a rev suffix', ({ position, text }) => {
		stageQuery(MotorClient, 'getPosition', { data: position })

		renderSubject()

		const row = within(screen.getByRole('group', { name: 'Position' }))
		expect(row.getByText(text)).toBeInTheDocument()
		expect(row.getByText('rev')).toBeInTheDocument()
	})

	it('draws a dash readout under a busy loading bar before the first position reply', () => {
		renderSubject()

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
		const readout = screen.getByRole('group', { name: 'Position' })
		expect(readout).toHaveTextContent('-')
		expect(readout.closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
	})

	it('shows - and no rev unit when the motor does not report position', () => {
		stageQuery(MotorClient, 'getProperties', { data: { positionReporting: false } })
		stageQuery(MotorClient, 'getPosition', { data: 12.5 })

		renderSubject()

		const group = within(screen.getByRole('group', { name: 'Position' }))
		expect(group.getByText('-')).toBeInTheDocument()
		expect(group.queryByText('rev')).not.toBeInTheDocument()
	})

	it('shows why in visible text that describes the Position group', () => {
		stageQuery(MotorClient, 'getProperties', { data: { positionReporting: false } })
		stageQuery(MotorClient, 'getPosition', { data: 12.5 })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Position' })).toHaveAccessibleDescription(
			UNSUPPORTED_MESSAGE
		)

		expect(screen.getByText(UNSUPPORTED_MESSAGE)).toBeVisible()
	})

	it('shows no reason while the motor reports its position', () => {
		renderSubject()

		expect(screen.queryByText(UNSUPPORTED_MESSAGE)).not.toBeInTheDocument()
	})

	it.each([
		{ positionReporting: true, enabled: true },
		{ positionReporting: false, enabled: false },
	])(
		'asks getPosition every second with enabled $enabled when positionReporting is $positionReporting',
		({ positionReporting, enabled }) => {
			stageQuery(MotorClient, 'getProperties', { data: { positionReporting } })

			renderSubject()

			expect(queryRequest('getPosition').options).toEqual({ enabled, refetchInterval: 1000 })
		}
	)

	it('stops polling getPosition while Pause is pressed', async () => {
		stageQuery(MotorClient, 'getPosition', { data: 12.5 })
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getPosition').options).toEqual({ enabled: true, refetchInterval: false })
	})

	it('refetches getPosition when Refresh is pressed', async () => {
		stageQuery(MotorClient, 'getPosition', { data: 12.5 })
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesBefore = queryRequest('getPosition').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getPosition').fetches).toBeGreaterThan(fetchesBefore)
	})

	it('draws no poll control when the motor does not report position', () => {
		stageQuery(MotorClient, 'getProperties', { data: { positionReporting: false } })
		stageQuery(MotorClient, 'getPosition', { data: 12.5 })

		renderSubject()

		expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument()
	})

	it("shows the position error in the section's error indicator", async () => {
		stageQuery(MotorClient, 'getPosition', { error: new Error('motor position unavailable') })

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetPosition: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/motor position unavailable/iu)).toBeInTheDocument()
	})

	it("shows the properties error in the section's error indicator", async () => {
		stageQuery(MotorClient, 'getProperties', { error: new Error('properties unavailable') })

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetPosition: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/properties unavailable/iu)).toBeInTheDocument()
	})
})

describe('Motor GetPosition widget in a 320 px pane', () => {
	beforeEach(() => {
		stageQuery(MotorClient, 'getProperties', { data: { positionReporting: true } })
		stageQuery(MotorClient, 'getPosition', { data: -12345.6789 })
	})

	it('clips a large negative position inside the readout instead of scrolling', async () => {
		const { pane, root } = await renderInPane(Subject)

		expect(
			within(screen.getByRole('group', { name: 'Position' })).getByText('-12345.6789')
		).toBeInTheDocument()

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
