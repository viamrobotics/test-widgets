import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { taskApi, TaskClient, Timestamp } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetTaskStatusWidget.svelte'

const props = { partID: 'test-part', resourceName: 'test-task' }

const runningStatus = new taskApi.GetTaskStatusResponse({
	phase: taskApi.Phase.RUNNING,
	startedAt: Timestamp.fromDate(new Date(2026, 0, 1, 12, 30, 15)),
	progress: new taskApi.Progress({ message: 'Moving to the board', fraction: 0.25 }),
	lastResult: new taskApi.Result({ outcome: 'done' }),
})

function renderSubject() {
	return render(InWidgetsProvider, { props: { component: Subject, props } })
}

function readout(label: string) {
	return screen.getByRole('group', { name: label }).textContent.trim()
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Task GetTaskStatus widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(TaskClient, 'getTaskStatus', { data: runningStatus })
	})

	it('reads the phase as a word', () => {
		renderSubject()

		expect(readout('Phase')).toBe('Running')
	})

	it('reads the progress message and the last outcome', () => {
		renderSubject()

		expect(readout('Progress')).toBe('Moving to the board')
		expect(readout('Last outcome')).toBe('done')
	})

	it('draws a progress bar at the fraction', () => {
		renderSubject()

		expect(screen.getByRole('progressbar', { name: 'Task progress' })).toHaveAttribute(
			'aria-valuenow',
			'0.25'
		)
	})

	it('reads an idle task with no progress as dashes', () => {
		stageQuery(TaskClient, 'getTaskStatus', {
			data: new taskApi.GetTaskStatusResponse({ phase: taskApi.Phase.IDLE }),
		})

		renderSubject()

		expect(readout('Phase')).toBe('Idle')
		expect(readout('Progress')).toBe('-')
		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
	})

	it('polls getTaskStatus every second by default', () => {
		renderSubject()

		expect(queryRequest('getTaskStatus').options.refetchInterval).toBe(1000)
	})

	it('stops polling on Pause', async () => {
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getTaskStatus').options.refetchInterval).toBe(false)
	})

	it("shows a failing read in the section's error indicator", async () => {
		stageQuery(TaskClient, 'getTaskStatus', { error: new Error('task unreachable') })

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetTaskStatus: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/task unreachable/iu)).toBeInTheDocument()
	})
})

describe('Task GetTaskStatus widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		stageQuery(TaskClient, 'getTaskStatus', { data: runningStatus })

		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
