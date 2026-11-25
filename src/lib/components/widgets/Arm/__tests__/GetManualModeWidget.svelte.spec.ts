import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { armApi, ArmClient } from '@viamrobotics/sdk'
import { renderInPane } from '#lib/components/__tests__/__fixtures__/render-in-pane.js'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetManualModeWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const UNSUPPORTED_HINT = 'This arm does not support manual mode.'

const stageSupport = (supportManualMode: boolean) => {
	stageQuery(ArmClient, 'getProperties', {
		data: new armApi.GetPropertiesResponse({ supportManualMode }),
	})
}

const renderSubject = () =>
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-arm' },
	})

const manualModeGroup = () => screen.getByRole('group', { name: 'Manual mode' })

describe('Arm GetManualMode widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageSupport(true)
		stageQuery(ArmClient, 'getManualMode', { data: true })
	})

	it('reads getProperties once', () => {
		renderSubject()

		expect(queryRequest('getProperties').options.refetchInterval).toBe(false)
	})

	it.each([
		{ data: true, text: 'On' },
		{ data: false, text: 'Off' },
	])('shows $text when the arm reports manual mode $data', ({ data, text }) => {
		stageQuery(ArmClient, 'getManualMode', { data })

		renderSubject()

		expect(manualModeGroup()).toHaveTextContent(text)
	})

	it('shows - when the arm does not support manual mode', () => {
		stageSupport(false)

		renderSubject()

		expect(manualModeGroup()).toHaveTextContent('-')
	})

	it('names the unsupported reason from the group, with no focus stop on the dash', () => {
		stageSupport(false)

		renderSubject()

		const group = manualModeGroup()
		expect(screen.getByText(UNSUPPORTED_HINT)).toBeVisible()
		expect(group).toHaveAccessibleDescription(UNSUPPORTED_HINT)
		expect(group.querySelector('[tabindex]')).toBeNull()
	})

	it('draws no unsupported hint when the arm supports manual mode', () => {
		renderSubject()

		expect(screen.queryByText(UNSUPPORTED_HINT)).not.toBeInTheDocument()
	})

	it('draws the loading bar while the first reads are in flight', () => {
		stageQuery(ArmClient, 'getProperties', {})

		renderSubject()

		expect(screen.getByRole('progressbar')).toHaveAccessibleName('Loading')
	})

	it('shows - and no hint when the properties read fails', () => {
		stageQuery(ArmClient, 'getProperties', { error: new Error('properties unreadable') })

		renderSubject()

		expect(manualModeGroup()).toHaveTextContent('-')
		expect(screen.queryByText(UNSUPPORTED_HINT)).not.toBeInTheDocument()
	})

	it('shows - and no hint when the manual mode read fails', () => {
		stageQuery(ArmClient, 'getManualMode', { error: new Error('manual mode unreadable') })

		renderSubject()

		expect(manualModeGroup()).toHaveTextContent('-')
		expect(screen.queryByText(UNSUPPORTED_HINT)).not.toBeInTheDocument()
	})

	it('labels the dot with the concept, not the value', () => {
		renderSubject()

		expect(screen.getByRole('img', { name: 'Manual mode' })).toBeInTheDocument()
		expect(screen.getAllByText('On')).toHaveLength(1)
	})

	it.each([
		{ supported: true, enabled: true },
		{ supported: false, enabled: false },
	])(
		'polls getManualMode every second with enabled $enabled when support is $supported',
		({ supported, enabled }) => {
			stageSupport(supported)

			renderSubject()

			expect(queryRequest('getManualMode').options).toEqual({ refetchInterval: 1000, enabled })
		}
	)

	it('stops polling on Pause', async () => {
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getManualMode').options).toEqual({
			refetchInterval: false,
			enabled: true,
		})
	})

	it('refetches getManualMode on Refresh', async () => {
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesBefore = queryRequest('getManualMode').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getManualMode').fetches).toBe(fetchesBefore + 1)
	})

	it('keeps a paused poll paused across a remount', async () => {
		const first = renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		renderSubject()

		expect(screen.getByText('Paused')).toBeInTheDocument()
	})

	it('draws no poll control when the arm does not support manual mode', () => {
		stageSupport(false)

		renderSubject()

		expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument()
	})

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(ArmClient, 'getManualMode', { error: new Error('arm manual mode unreadable') })

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetManualMode: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/arm manual mode unreadable/iu)).toBeInTheDocument()
	})
})

describe('Arm GetManualMode widget in a pane', () => {
	beforeEach(() => {
		localStorage.clear()
		stageSupport(true)
		stageQuery(ArmClient, 'getManualMode', { data: true })
	})

	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject, { resourceName: 'test-arm' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
