import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { SlamClient, SlamPosition } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetPositionWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const REFETCH_KEY = 'control-card-refresh/test-part/test-slam/slam/getPosition'

const stagePosition = () => {
	stageQuery(SlamClient, 'getPosition', {
		data: new SlamPosition({ pose: { x: 1, y: 2, z: 3, oX: 0, oY: 0, oZ: 1, theta: 0 } }),
	})
}

const renderSubject = () =>
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-slam' },
	})

describe('SLAM GetPosition widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('renders the position in millimeters, as the method returns it', () => {
		stageQuery(SlamClient, 'getPosition', {
			data: new SlamPosition({
				pose: { x: 1234, y: 5678, z: 9012, oX: 0, oY: 0, oZ: 0, theta: 0 },
			}),
		})

		renderSubject()

		const position = screen.getByRole('group', { name: 'Current position' })
		expect(position.textContent).toMatch(/1234\.00\s*mm/u)
		expect(position.textContent).toMatch(/5678\.00\s*mm/u)
		expect(position.textContent).toMatch(/9012\.00\s*mm/u)
	})

	it('draws no position when the read fails with no data', () => {
		stageQuery(SlamClient, 'getPosition', { error: new Error('slam position unavailable') })

		renderSubject()

		expect(screen.queryByRole('group', { name: 'Current position' })).not.toBeInTheDocument()
	})

	it('polls getPosition once a second until Pause is pressed', async () => {
		stagePosition()
		renderSubject()
		expect(queryRequest('getPosition').options.refetchInterval).toBe(1000)

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getPosition').options.refetchInterval).toBe(false)
	})

	it('refetches getPosition when Refresh is pressed', async () => {
		stagePosition()
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesBefore = queryRequest('getPosition').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getPosition').fetches).toBe(fetchesBefore + 1)
	})

	it('keeps the poll rate under slam/getPosition for this resource', async () => {
		stagePosition()
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(localStorage.getItem(REFETCH_KEY)).toBe('false')
	})

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(SlamClient, 'getPosition', { error: new Error('slam position unavailable') })

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetPosition: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/slam position unavailable/iu)).toBeInTheDocument()
	})
})
