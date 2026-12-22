import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { taskApi, TaskClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import {
	queryRequests,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import GetTaskStatusWidget from '../GetTaskStatusWidget.svelte'
import Subject from '../TaskStatusPill.svelte'

const props = { partID: 'test-part', resourceName: 'test-task' }

const otherTaskStatus = {
	component: GetTaskStatusWidget,
	props: { ...props, resourceName: 'other-task' },
}

function stagePhase(phase: taskApi.Phase, fraction?: number) {
	stageQuery(TaskClient, 'getTaskStatus', {
		data: new taskApi.GetTaskStatusResponse({
			phase,
			progress: fraction === undefined ? undefined : { message: 'Moving', fraction },
		}),
	})
}

function renderSubject() {
	return render(InWidgetsProvider, { props: { component: Subject, props } })
}

function pollIntervals() {
	return queryRequests()
		.filter(({ method }) => method === 'getTaskStatus')
		.map(({ options }) => options.refetchInterval)
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Task Status', () => {
	beforeEach(() => {
		localStorage.clear()
		stagePhase(taskApi.Phase.RUNNING, 0.25)
	})

	it.each([
		{ phase: taskApi.Phase.RUNNING, text: 'Running', tone: 'badge-success' },
		{ phase: taskApi.Phase.IDLE, text: 'Idle', tone: 'badge-neutral' },
		{ phase: taskApi.Phase.UNSPECIFIED, text: 'Unknown', tone: 'badge-neutral' },
	])('reads $text as a $tone status', ({ phase, text, tone }) => {
		stagePhase(phase)

		renderSubject()

		const status = screen.getByText(text)
		expect(status).toHaveRole('status')
		expect(status).toHaveClass(tone)
	})

	it('draws the progress as a bar and a percent', () => {
		renderSubject()

		expect(screen.getByRole('progressbar', { name: 'Task progress' })).toHaveAttribute(
			'aria-valuenow',
			'25'
		)
		expect(screen.getByText('25%')).toBeInTheDocument()
	})

	it('draws an empty bar for a fraction of 0', () => {
		stagePhase(taskApi.Phase.RUNNING, 0)

		renderSubject()

		expect(screen.getByText('0%')).toBeInTheDocument()
	})

	it('draws no progress for a task that reports no fraction', () => {
		stagePhase(taskApi.Phase.RUNNING)

		renderSubject()

		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
	})

	it('reads a dash and names the failure in the Status error indicator when the read fails', () => {
		stageQuery(TaskClient, 'getTaskStatus', { error: new Error('task unreachable') })

		renderSubject()

		expect(screen.getByText('-')).toHaveRole('status')
		expect(
			screen.getByRole('button', { name: 'Status: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})

	it('polls every 500 ms on its own', () => {
		renderSubject()

		expect(pollIntervals()).toEqual([500])
	})

	it('leaves the poll to a mounted GetTaskStatus, so Pause there stops every read', async () => {
		render(InWidgetsProvider, { props: { component: [Subject, GetTaskStatusWidget], props } })
		expect(pollIntervals(), 'before Pause').toEqual([false, 1000])

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(pollIntervals(), 'after Pause').toEqual([false, false])
	})

	it('polls every 500 ms again once GetTaskStatus unmounts', async () => {
		const { rerender } = render(InWidgetsProvider, {
			props: { component: [Subject, GetTaskStatusWidget], props },
		})

		await rerender({ component: [Subject] })

		expect(pollIntervals().at(0)).toBe(500)
	})

	it('stays off its own poll while one of two GetTaskStatus widgets is still mounted', async () => {
		const { rerender } = render(InWidgetsProvider, {
			props: { component: [Subject, GetTaskStatusWidget, GetTaskStatusWidget], props },
		})

		await rerender({ component: [Subject, GetTaskStatusWidget] })

		expect(pollIntervals().at(0)).toBe(false)
	})

	it('polls again once GetTaskStatus moves to another task', async () => {
		const { rerender } = render(InWidgetsProvider, {
			props: { component: [Subject, GetTaskStatusWidget], props },
		})

		await rerender({ component: [Subject, otherTaskStatus] })

		expect(pollIntervals().at(0)).toBe(500)
	})

	it('says updates are paused only while GetTaskStatus is paused', async () => {
		render(InWidgetsProvider, { props: { component: [Subject, GetTaskStatusWidget], props } })
		expect(
			screen.queryByText('Updates paused', { selector: ':not([role=status])' })
		).not.toBeInTheDocument()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		expect(
			screen.getByText('Updates paused', { selector: ':not([role=status])' })
		).toBeInTheDocument()

		await userEvent.click(screen.getByRole('button', { name: 'Resume' }))
		expect(
			screen.queryByText('Updates paused', { selector: ':not([role=status])' })
		).not.toBeInTheDocument()
	})

	it('drops the paused note once the paused GetTaskStatus unmounts', async () => {
		const { rerender } = render(InWidgetsProvider, {
			props: { component: [Subject, GetTaskStatusWidget], props },
		})
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		await rerender({ component: [Subject] })

		expect(
			screen.queryByText('Updates paused', { selector: ':not([role=status])' })
		).not.toBeInTheDocument()
	})

	it('keeps its own poll beside a GetTaskStatus for another task', () => {
		render(InWidgetsProvider, { props: { component: [Subject, otherTaskStatus], props } })

		expect(pollIntervals()).toEqual([500, 1000])
	})
})

describe('Task Status in a 320 px pane', () => {
	it('keeps its height and the place of its badge when progress appears', async () => {
		stagePhase(taskApi.Phase.IDLE)
		const { root } = await renderInPane(Subject)
		const heightBefore = root.getBoundingClientRect().height
		const badgeBefore = screen.getByText('Idle').getBoundingClientRect()

		stagePhase(taskApi.Phase.RUNNING, 1)
		await tick()

		const bar = screen.getByRole('progressbar', { name: 'Task progress' }).getBoundingClientRect()
		const badge = screen.getByText('Running').getBoundingClientRect()
		expect(root.getBoundingClientRect().height, 'the widget height').toBe(heightBefore)
		expect(badge.top, 'the badge top').toBe(badgeBefore.top)
		expect(bar.top, 'the bar is below the badge').toBeGreaterThanOrEqual(badge.bottom)
	})

	it('does not scroll horizontally at full progress', async () => {
		stagePhase(taskApi.Phase.RUNNING, 1)

		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
