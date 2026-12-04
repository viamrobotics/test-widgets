import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GripperClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../GetCurrentInputsWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-gripper' },
	})

describe('Gripper GetCurrentInputs widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(GripperClient, 'getCurrentInputs', { data: [0.62, 0.38] })
	})

	it('draws one readout per input, named by its label, with no unit', () => {
		renderSubject()

		expect(
			within(screen.getByRole('group', { name: 'Input 0' })).getByText('0.62')
		).toBeInTheDocument()
		expect(
			within(screen.getByRole('group', { name: 'Input 1' })).getByText('0.38')
		).toBeInTheDocument()
		expect(screen.queryByText('mm')).toBeNull()
	})

	it.each([
		{ read: 'fails', stage: { error: new Error('gripper unreachable') } },
		{ read: 'returns no inputs', stage: { data: [] } },
	])('reads one - row in the group named Inputs when the read $read', ({ stage }) => {
		stageQuery(GripperClient, 'getCurrentInputs', stage)

		renderSubject()

		expect(within(screen.getByRole('group', { name: 'Inputs' })).getByText('-')).toBeInTheDocument()
	})

	it('follows the polled data when the inputs change', async () => {
		renderSubject()

		stageQuery(GripperClient, 'getCurrentInputs', { data: [0.1, 0.9] })
		await tick()

		expect(
			within(screen.getByRole('group', { name: 'Input 0' })).getByText('0.10')
		).toBeInTheDocument()
		expect(
			within(screen.getByRole('group', { name: 'Input 1' })).getByText('0.90')
		).toBeInTheDocument()
	})

	it('polls getCurrentInputs every second by default', () => {
		renderSubject()

		expect(queryRequest('getCurrentInputs').options.refetchInterval).toBe(1000)
	})

	it('stops polling on Pause', async () => {
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getCurrentInputs').options.refetchInterval).toBe(false)
	})

	it('refetches getCurrentInputs on Refresh', async () => {
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const before = queryRequest('getCurrentInputs').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getCurrentInputs').fetches).toBe(before + 1)
	})

	it('resumes a paused poll when the widget mounts again', async () => {
		const first = renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		renderSubject()

		expect(screen.getByText('Paused')).toBeInTheDocument()
	})

	it("shows the query error in the section's indicator", () => {
		stageQuery(GripperClient, 'getCurrentInputs', { error: new Error('gripper unreachable') })

		renderSubject()

		expect(
			screen.getByRole('button', { name: 'GetCurrentInputs: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})

describe('Gripper GetCurrentInputs widget in a 320 px pane', () => {
	it('does not scroll horizontally with six long inputs', async () => {
		stageQuery(GripperClient, 'getCurrentInputs', {
			data: [-1234567.891, 9876543.21, -0.000123, 55555.5, -4444.44, 333333.3],
		})

		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
