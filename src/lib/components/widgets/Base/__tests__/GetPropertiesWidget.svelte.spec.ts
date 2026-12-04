import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { baseApi, BaseClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../GetPropertiesWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const LOADED = new baseApi.GetPropertiesResponse({
	widthMeters: 0.4,
	turningRadiusMeters: 1.25,
	wheelCircumferenceMeters: 0.31,
})

const renderSubject = () =>
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-base' },
	})

describe('Base GetProperties widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(BaseClient, 'getProperties', { data: LOADED })
	})

	it('names each readout by its visible label, with its value and the m suffix', () => {
		renderSubject()

		const width = within(screen.getByRole('group', { name: 'Width' }))
		expect(width.getByText('0.40')).toBeInTheDocument()
		expect(width.getByText('m')).toBeInTheDocument()
		const radius = within(screen.getByRole('group', { name: 'Turning radius' }))
		expect(radius.getByText('1.25')).toBeInTheDocument()
		expect(radius.getByText('m')).toBeInTheDocument()
		const circumference = within(screen.getByRole('group', { name: 'Wheel circumference' }))
		expect(circumference.getByText('0.31')).toBeInTheDocument()
		expect(circumference.getByText('m')).toBeInTheDocument()
	})

	it('draws the loading bar above busy readouts before the properties arrive', () => {
		stageQuery(BaseClient, 'getProperties', {})

		renderSubject()

		expect(screen.getByRole('progressbar')).toHaveAccessibleName('Loading')
		const width = screen.getByRole('group', { name: 'Width' })
		expect(width).toBeInTheDocument()
		expect(width.closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
	})

	it('shows a dash for each value when the read fails', () => {
		stageQuery(BaseClient, 'getProperties', { error: new Error('properties unavailable') })

		renderSubject()

		expect(screen.getAllByText('-')).toHaveLength(3)
		expect(screen.queryByText('m')).not.toBeInTheDocument()
	})

	it('polls getProperties every second by default', () => {
		renderSubject()

		expect(queryRequest('getProperties').options.refetchInterval).toBe(1000)
	})

	it('stops polling on Pause', async () => {
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getProperties').options.refetchInterval).toBe(false)
	})

	it('refetches once on Refresh', async () => {
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const before = queryRequest('getProperties').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getProperties').fetches).toBe(before + 1)
	})

	it('keeps a paused poll across a remount', async () => {
		const first = renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		renderSubject()

		expect(screen.getByText('Paused')).toBeInTheDocument()
	})

	it("shows the query error in the section's error indicator", () => {
		stageQuery(BaseClient, 'getProperties', { error: new Error('properties unavailable') })

		renderSubject()

		expect(
			screen.getByRole('button', { name: 'GetProperties: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})

describe('Base GetProperties widget in a 320 px pane', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(BaseClient, 'getProperties', {
			data: new baseApi.GetPropertiesResponse({
				widthMeters: 100.45,
				turningRadiusMeters: 100.25,
				wheelCircumferenceMeters: 100.31,
			}),
		})
	})

	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
