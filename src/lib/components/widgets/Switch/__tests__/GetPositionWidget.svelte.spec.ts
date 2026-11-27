import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { SwitchClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../GetPositionWidget.svelte'
import PositionView from '../PositionView.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const PROPS = { partID: 'test-part', resourceName: 'test-switch' }

const renderSubject = () => render(Subject, { props: PROPS })

describe('Switch GetPosition widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(SwitchClient, 'getPosition', { data: 1 })
	})

	it('reads the index GetPosition returns', () => {
		renderSubject()

		expect(screen.getByRole('group', { name: 'Position' }).textContent.trim()).toBe('1')
	})

	it('reads position 0', () => {
		stageQuery(SwitchClient, 'getPosition', { data: 0 })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Position' }).textContent.trim()).toBe('0')
	})

	it('polls getPosition every second by default', () => {
		renderSubject()

		expect(queryRequest('getPosition').options.refetchInterval).toBe(1000)
	})

	it('stops polling on Pause', async () => {
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getPosition').options.refetchInterval).toBe(false)
	})

	it('refetches on Refresh', async () => {
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesBefore = queryRequest('getPosition').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getPosition').fetches).toBe(fetchesBefore + 1)
	})

	it('keeps the poll rate under switch/getPosition, so SetPosition reads Paused', async () => {
		stageQuery(SwitchClient, 'getNumberOfPositions', { data: [3, ['Off', 'On', 'Auto']] })
		const { unmount } = renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		unmount()

		render(InWidgetsProvider, { props: { component: PositionView, props: PROPS } })

		expect(screen.getByText('Paused')).toBeInTheDocument()
	})

	it("shows a failing read in the section's error indicator", async () => {
		stageQuery(SwitchClient, 'getPosition', { error: new Error('switch unreachable') })

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetPosition: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/switch unreachable/iu)).toBeInTheDocument()
	})
})

describe('Switch GetPosition widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		stageQuery(SwitchClient, 'getPosition', { data: 123456789 })

		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
