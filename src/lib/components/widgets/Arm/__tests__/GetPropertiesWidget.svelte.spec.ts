import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { armApi, ArmClient } from '@viamrobotics/sdk'
import { renderInPane } from '#lib/components/__tests__/__fixtures__/render-in-pane.js'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetPropertiesWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const stageProperties = (supportManualMode: boolean, supportCartesianCommands: boolean) => {
	stageQuery(ArmClient, 'getProperties', {
		data: new armApi.GetPropertiesResponse({ supportManualMode, supportCartesianCommands }),
	})
}

const renderWidget = () =>
	render(Subject, { props: { partID: 'test-part', resourceName: 'test-arm' } })

describe('Arm GetProperties widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it.each([
		{ manual: true, cartesian: false, manualText: 'Yes', cartesianText: 'No' },
		{ manual: false, cartesian: true, manualText: 'No', cartesianText: 'Yes' },
		{ manual: true, cartesian: true, manualText: 'Yes', cartesianText: 'Yes' },
		{ manual: false, cartesian: false, manualText: 'No', cartesianText: 'No' },
	])(
		'draws Manual mode $manualText and Cartesian commands $cartesianText for flags $manual and $cartesian',
		({ manual, cartesian, manualText, cartesianText }) => {
			stageProperties(manual, cartesian)
			renderWidget()

			expect(screen.getByRole('group', { name: 'Manual mode' })).toHaveTextContent(manualText)
			expect(screen.getByRole('group', { name: 'Cartesian commands' })).toHaveTextContent(
				cartesianText
			)
		}
	)

	it('reads - when the read fails', () => {
		stageQuery(ArmClient, 'getProperties', { error: new Error('arm unreachable') })
		renderWidget()

		expect(screen.getByRole('group', { name: 'Manual mode' })).toHaveTextContent('-')
		expect(screen.getByRole('group', { name: 'Cartesian commands' })).toHaveTextContent('-')
	})

	it('draws the loading bar while the first read is in flight', () => {
		renderWidget()

		expect(screen.getByRole('progressbar')).toHaveAccessibleName('Loading')
	})

	it('polls getProperties every second by default', () => {
		stageProperties(false, false)
		renderWidget()

		expect(queryRequest('getProperties').options.refetchInterval).toBe(1000)
	})

	it('stops polling on Pause', async () => {
		stageProperties(false, false)
		renderWidget()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getProperties').options.refetchInterval).toBe(false)
	})

	it('refetches getProperties on Refresh', async () => {
		stageProperties(false, false)
		renderWidget()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesBefore = queryRequest('getProperties').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getProperties').fetches).toBe(fetchesBefore + 1)
	})

	it('keeps a paused poll paused across a remount', async () => {
		stageProperties(false, false)
		const first = renderWidget()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		renderWidget()

		expect(queryRequest('getProperties').options.refetchInterval).toBe(false)
		expect(screen.getByText('Paused')).toBeInTheDocument()
	})

	it('shows the query error in the section indicator', () => {
		stageQuery(ArmClient, 'getProperties', { error: new Error('arm unreachable') })
		renderWidget()

		expect(
			screen.getByRole('button', { name: 'GetProperties: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})

describe('Arm GetProperties widget in a pane', () => {
	beforeEach(() => {
		localStorage.clear()
		stageProperties(true, true)
	})

	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject, { resourceName: 'test-arm' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
