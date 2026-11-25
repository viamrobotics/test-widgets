import { fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GantryClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../GetPositionWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-gantry' },
	})

describe('Gantry GetPosition widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('renders one row per axis, numbered from 0, with its position in mm', () => {
		stageQuery(GantryClient, 'getPosition', { data: [12.35, 67.89] })

		renderSubject()

		const axes = within(screen.getByRole('group', { name: 'Axis positions' }))
		expect(axes.getByRole('group', { name: 'Axis 0' })).toHaveTextContent('12.35 mm')
		expect(axes.getByRole('group', { name: 'Axis 1' })).toHaveTextContent('67.89 mm')
		expect(axes.queryByRole('group', { name: 'Axis 2' })).not.toBeInTheDocument()
	})

	it('draws no rows while the position has not arrived', () => {
		renderSubject()

		expect(screen.queryByRole('group', { name: 'Axis positions' })).not.toBeInTheDocument()
	})

	it('polls getPosition every second by default', () => {
		stageQuery(GantryClient, 'getPosition', { data: [1, 2] })

		renderSubject()

		expect(queryRequest('getPosition').options.refetchInterval).toBe(1000)
	})

	it('stops polling after Pause', async () => {
		stageQuery(GantryClient, 'getPosition', { data: [1, 2] })
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getPosition').options.refetchInterval).toBe(false)
	})

	it('refetches the position query on Refresh', async () => {
		stageQuery(GantryClient, 'getPosition', { data: [1, 2] })
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const before = queryRequest('getPosition').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getPosition').fetches).toBe(before + 1)
	})

	it('keeps a paused rate under gantry/getPosition across a remount', async () => {
		stageQuery(GantryClient, 'getPosition', { data: [1, 2] })
		const first = renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		renderSubject()

		expect(screen.getByText('Paused')).toBeInTheDocument()
		expect(queryRequest('getPosition').options.refetchInterval, 'the remounted query').toBe(false)
	})

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(GantryClient, 'getPosition', { error: new Error('gantry position unavailable') })

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetPosition: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/gantry position unavailable/iu)).toBeInTheDocument()
	})
})

describe('Gantry GetPosition widget in a 320 px pane', () => {
	it('does not scroll horizontally with four-digit positions', async () => {
		stageQuery(GantryClient, 'getPosition', { data: [-1234.56, 8888.88, 1234.56] })

		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
