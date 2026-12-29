import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MotorClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetPropertiesWidget.svelte'

function renderSubject() {
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-motor' },
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Motor GetProperties widget', () => {
	beforeEach(() => {
		stageQuery(MotorClient, 'getProperties', { data: { positionReporting: true } })
	})

	it('renders the GetProperties section heading', () => {
		renderSubject()

		expect(screen.getByRole('heading', { name: 'GetProperties' })).toBeInTheDocument()
	})

	it('shows Supported when the motor reports its position', () => {
		renderSubject()

		expect(screen.getByText('Position reporting')).toBeInTheDocument()
		expect(screen.getByRole('group', { name: 'Position reporting' })).toHaveTextContent('Supported')
	})

	it('shows Not supported when the motor does not report its position', () => {
		stageQuery(MotorClient, 'getProperties', { data: { positionReporting: false } })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Position reporting' })).toHaveTextContent(
			'Not supported'
		)
	})

	it.each([
		{ positionReporting: true, label: 'Supported' },
		{ positionReporting: false, label: 'Not supported' },
	])(
		'labels the dot $label while positionReporting is $positionReporting',
		({ positionReporting, label }) => {
			stageQuery(MotorClient, 'getProperties', { data: { positionReporting } })

			renderSubject()

			const group = within(screen.getByRole('group', { name: 'Position reporting' }))
			expect(group.getByRole('img', { hidden: true })).toHaveAttribute('aria-label', label)
		}
	)

	it('exposes no image to assistive technology, since the text beside the dot says the state', () => {
		renderSubject()

		const group = within(screen.getByRole('group', { name: 'Position reporting' }))
		expect(group.queryByRole('img')).not.toBeInTheDocument()
	})

	it('reads a dash in the group, with no dot, when the properties read fails', () => {
		stageQuery(MotorClient, 'getProperties', { error: new Error('properties unavailable') })

		renderSubject()

		const group = within(screen.getByRole('group', { name: 'Position reporting' }))
		expect(group.getByText('-')).toBeInTheDocument()
		expect(group.queryByRole('img', { hidden: true })).not.toBeInTheDocument()
	})

	it('reads getProperties once, without polling', () => {
		renderSubject()

		expect(queryRequest('getProperties').options.refetchInterval).toBe(false)
	})

	it('reads getProperties again on Refresh', async () => {
		renderSubject()
		const fetchesBefore = queryRequest('getProperties').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh properties' }))

		expect(queryRequest('getProperties').fetches).toBe(fetchesBefore + 1)
	})

	it("shows the query error in the section's error indicator", () => {
		stageQuery(MotorClient, 'getProperties', { error: new Error('properties unavailable') })

		renderSubject()

		expect(
			screen.getByRole('button', { name: 'GetProperties: 1 error, show details' })
		).toBeInTheDocument()
	})
})

describe('Motor GetProperties widget in a 320 px pane', () => {
	beforeEach(() => {
		stageQuery(MotorClient, 'getProperties', { data: { positionReporting: false } })
	})

	it('fits the widest state, a dot beside Not supported, without scrolling', async () => {
		const { pane, root } = await renderInPane(Subject)

		const readout = screen.getByRole('group', { name: 'Position reporting' })
		expect(readout.scrollWidth, 'the readout holds the dot and Not supported').toBeLessThanOrEqual(
			readout.clientWidth
		)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
