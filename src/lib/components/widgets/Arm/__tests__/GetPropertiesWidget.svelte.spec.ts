import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { armApi, ArmClient } from '@viamrobotics/sdk'
import { renderInPane } from '#lib/components/__tests__/fixtures/render-in-pane.js'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetPropertiesWidget.svelte'

function stageProperties(supportManualMode: boolean, supportCartesianCommands: boolean) {
	stageQuery(ArmClient, 'getProperties', {
		data: new armApi.GetPropertiesResponse({ supportManualMode, supportCartesianCommands }),
	})
}

function renderWidget() {
	return render(Subject, { props: { partID: 'test-part', resourceName: 'test-arm' } })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Arm GetProperties widget', () => {
	it.each([
		{ manual: true, cartesian: false, manualText: 'Supported', cartesianText: 'Not supported' },
		{ manual: false, cartesian: true, manualText: 'Not supported', cartesianText: 'Supported' },
		{ manual: true, cartesian: true, manualText: 'Supported', cartesianText: 'Supported' },
		{
			manual: false,
			cartesian: false,
			manualText: 'Not supported',
			cartesianText: 'Not supported',
		},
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

	it('reads getProperties once, without polling', () => {
		stageProperties(false, false)
		renderWidget()

		expect(queryRequest('getProperties').options.refetchInterval).toBe(false)
	})

	it('reads getProperties again on Refresh', async () => {
		stageProperties(false, false)
		renderWidget()
		const fetchesBefore = queryRequest('getProperties').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh properties' }))

		expect(queryRequest('getProperties').fetches).toBe(fetchesBefore + 1)
	})

	it('shows the query error in the section indicator', () => {
		stageQuery(ArmClient, 'getProperties', { error: new Error('arm unreachable') })
		renderWidget()

		expect(
			screen.getByRole('button', { name: 'GetProperties: 1 error, show details' })
		).toBeInTheDocument()
	})
})

describe('Arm GetProperties widget in a pane', () => {
	beforeEach(() => {
		stageProperties(true, true)
	})

	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject, { resourceName: 'test-arm' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
