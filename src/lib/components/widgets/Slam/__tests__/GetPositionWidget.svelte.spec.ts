import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { SlamClient, SlamPosition } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetPositionWidget.svelte'

const REFETCH_KEY = 'control-card-refresh/test-part/test-slam/slam/getPosition'

function stagePosition() {
	stageQuery(SlamClient, 'getPosition', {
		data: new SlamPosition({ pose: { x: 1, y: 2, z: 3, oX: 0, oY: 0, oZ: 1, theta: 0 } }),
	})
}

function longPosition() {
	return new SlamPosition({
		pose: {
			x: -1234.56,
			y: -1234.56,
			z: -1234.56,
			oX: -0.7071,
			oY: -0.7071,
			oZ: -0.7071,
			theta: -179.99,
		},
	})
}

function renderSubject() {
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-slam' },
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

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

		const position = screen.getByRole('group', { name: 'Current position (mm)' })
		expect(position.textContent).toContain('1234.00')
		expect(position.textContent).toContain('5678.00')
		expect(position.textContent).toContain('9012.00')
	})

	it('keeps the readouts empty and Copy held back when the read fails with no data', () => {
		stageQuery(SlamClient, 'getPosition', { error: new Error('slam position unavailable') })

		renderSubject()

		expect(screen.getByRole('group', { name: 'X' })).toHaveTextContent('-')
		expect(screen.getByRole('button', { name: /copy/iu })).toBeDisabled()
	})

	it.each([
		{ width: 302, situation: 'in a 302 px widget' },
		{ width: 388, situation: 'once all four orientation cells share a row' },
	])('shows long values whole $situation', async ({ width }) => {
		stageQuery(SlamClient, 'getPosition', { data: longPosition() })

		await renderInPane(Subject, { width })

		for (const value of ['-1234.56', '-0.7071', '-179.99']) {
			for (const element of screen.getAllByText(value)) {
				expect(element.scrollWidth, `${value} at ${width} px`).toBeLessThanOrEqual(
					element.clientWidth
				)
			}
		}
	})

	it.each([
		{ width: 387, sharesRow: false },
		{ width: 388, sharesRow: true },
	])('puts θ beside OX: $sharesRow at $width px', async ({ width, sharesRow }) => {
		stagePosition()

		await renderInPane(Subject, { width })

		const top = (name: string) => screen.getByRole('group', { name }).getBoundingClientRect().top
		expect(top('θ') === top('OX')).toBe(sharesRow)
	})

	it('keeps its height when the first reply arrives', async () => {
		stageQuery(SlamClient, 'getPosition', {})
		const { root } = await renderInPane(Subject)
		const heightBefore = root.getBoundingClientRect().height

		stageQuery(SlamClient, 'getPosition', { data: longPosition() })
		await expect.poll(() => screen.queryAllByText('-1234.56')).toHaveLength(3)

		expect(root.getBoundingClientRect().height).toBe(heightBefore)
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
		await fireEvent.click(
			screen.getByRole('button', { name: 'GetPosition: 1 error, show details' })
		)

		expect(screen.getByText(/slam position unavailable/iu)).toBeInTheDocument()
	})
})
