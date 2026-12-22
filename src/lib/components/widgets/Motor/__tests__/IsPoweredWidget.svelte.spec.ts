import { fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MotorClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../IsPoweredWidget.svelte'

function renderSubject() {
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-motor' },
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Motor IsPowered widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('renders the IsPowered section heading', () => {
		renderSubject()

		expect(screen.getByRole('heading', { name: 'IsPowered' })).toBeInTheDocument()
	})

	it('shows a Powered dot and the power percent to one decimal while powered', () => {
		stageQuery(MotorClient, 'isPowered', { data: [true, 0.5] })

		renderSubject()

		const row = within(screen.getByRole('group', { name: 'Power' }))
		expect(row.getByRole('img', { name: 'Powered' })).toBeInTheDocument()
		expect(row.getByText('50.0%')).toBeInTheDocument()
	})

	it.each([
		{ power: 0.12345, text: '12.3%' },
		{ power: 0, text: '0.0%' },
	])('shows $text while powered at a power of $power', ({ power, text }) => {
		stageQuery(MotorClient, 'isPowered', { data: [true, power] })

		renderSubject()

		expect(within(screen.getByRole('group', { name: 'Power' })).getByText(text)).toBeInTheDocument()
	})

	it('shows a Not powered dot and - while not powered', () => {
		stageQuery(MotorClient, 'isPowered', { data: [false, 0.5] })

		renderSubject()

		const row = within(screen.getByRole('group', { name: 'Power' }))
		expect(row.getByRole('img', { name: 'Not powered' })).toBeInTheDocument()
		expect(row.getByText('-')).toBeInTheDocument()
		expect(row.queryByText(/%/u)).not.toBeInTheDocument()
	})

	it('draws a dash readout under a busy loading bar before the first reply', () => {
		renderSubject()

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
		expect(screen.getByRole('group', { name: 'Power' }).closest('[aria-busy]')).toHaveAttribute(
			'aria-busy',
			'true'
		)

		expect(screen.getByRole('group', { name: 'Power' })).toHaveTextContent('-')
	})

	it('asks isPowered every second', () => {
		renderSubject()

		expect(queryRequest('isPowered').options).toEqual({ refetchInterval: 1000 })
	})

	it('stops polling isPowered while Pause is pressed', async () => {
		stageQuery(MotorClient, 'isPowered', { data: [true, 0.5] })
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('isPowered').options).toEqual({ refetchInterval: false })
	})

	it('refetches isPowered when Refresh is pressed', async () => {
		stageQuery(MotorClient, 'isPowered', { data: [true, 0.5] })
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesBefore = queryRequest('isPowered').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('isPowered').fetches).toBeGreaterThan(fetchesBefore)
	})

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(MotorClient, 'isPowered', { error: new Error('power state unavailable') })

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'IsPowered: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/power state unavailable/iu)).toBeInTheDocument()
	})
})

describe('Motor IsPowered widget in a 320 px pane', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(MotorClient, 'isPowered', { data: [true, 1] })
	})

	it('fits the widest state, a dot beside 100.0%, without scrolling', async () => {
		const { pane, root } = await renderInPane(Subject)

		const readout = screen.getByRole('group', { name: 'Power' })
		expect(readout).toHaveTextContent('100.0%')
		expect(readout.scrollWidth, 'the readout clips none of the value').toBeLessThanOrEqual(
			readout.clientWidth
		)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
