import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GripperClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../IsHoldingSomethingWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-gripper' },
	})

describe('Gripper IsHoldingSomething', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(GripperClient, 'isHoldingSomething', { data: false })
	})

	it.each([
		{ stage: { error: new Error('gripper unreachable') }, text: '-', tone: 'badge-neutral' },
		{ stage: { data: false }, text: 'Empty', tone: 'badge-neutral' },
		{ stage: { data: true }, text: 'Holding', tone: 'badge-success' },
	])('reads $text as a $tone status', ({ stage, text, tone }) => {
		stageQuery(GripperClient, 'isHoldingSomething', stage)

		renderSubject()

		const status = screen.getByText(text)
		expect(status).toHaveRole('status')
		expect(status).toHaveClass(tone)
	})

	it('polls isHoldingSomething every second by default', () => {
		renderSubject()

		expect(queryRequest('isHoldingSomething').options.refetchInterval).toBe(1000)
	})

	it('stops polling on Pause', async () => {
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('isHoldingSomething').options.refetchInterval).toBe(false)
	})

	it('refetches isHoldingSomething on Refresh', async () => {
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const before = queryRequest('isHoldingSomething').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('isHoldingSomething').fetches).toBe(before + 1)
	})

	it('keeps the poll rate paused when the widget mounts again', async () => {
		const first = renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		renderSubject()

		expect(screen.getByText('Paused')).toBeInTheDocument()
	})

	it("shows a failed read in the section's error indicator", () => {
		stageQuery(GripperClient, 'isHoldingSomething', { error: new Error('gripper unreachable') })

		renderSubject()

		expect(
			screen.getByRole('button', { name: 'IsHoldingSomething: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})

describe('Gripper IsHoldingSomething in a 320 px pane', () => {
	it('does not scroll horizontally while the gripper holds something', async () => {
		stageQuery(GripperClient, 'isHoldingSomething', { data: true })

		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
