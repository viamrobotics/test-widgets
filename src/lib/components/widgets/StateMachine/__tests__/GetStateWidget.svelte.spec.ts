import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { stateMachineApi, StateMachineClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetStateWidget.svelte'

const props = { partID: 'test-part', resourceName: 'test-state-machine' }

const runningState = stateMachineApi.GetStateResponse.fromJson({
	path: ['playing', 'wait-human-move'],
	status: 'STATUS_RUNNING',
	context: { side: 'white' },
	jobId: 'job-7',
	seq: '7',
	taskProgress: { message: 'Waiting for the human move', fraction: 0.4 },
})

function renderSubject() {
	return render(Subject, { props })
}

function readout(label: string) {
	return screen.getByRole('group', { name: label }).textContent.trim()
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('StateMachine GetState widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(StateMachineClient, 'getState', { data: runningState })
	})

	it('reads the state path joined with dots', () => {
		renderSubject()

		expect(readout('State')).toBe('playing.wait-human-move')
	})

	it('reads the status as a word, the seq, and the job', () => {
		renderSubject()

		expect(readout('Status')).toBe('Running')
		expect(readout('Seq')).toBe('7')
		expect(readout('Job')).toBe('job-7')
	})

	it('reads the task progress and draws its bar', () => {
		renderSubject()

		expect(readout('Task progress')).toBe('Waiting for the human move')
		expect(screen.getByRole('progressbar', { name: 'Task progress' })).toHaveAttribute(
			'aria-valuenow',
			'0.4'
		)
	})

	it('prints the context as JSON', () => {
		renderSubject()

		expect(JSON.parse(screen.getByRole('code').textContent)).toEqual({ side: 'white' })
	})

	it('reads a stopped machine with an empty context as dashes and no context block', () => {
		stageQuery(StateMachineClient, 'getState', {
			data: stateMachineApi.GetStateResponse.fromJson({ status: 'STATUS_STOPPED', context: {} }),
		})

		renderSubject()

		expect(readout('State')).toBe('-')
		expect(readout('Status')).toBe('Stopped')
		expect(screen.queryByRole('code')).not.toBeInTheDocument()
	})

	it('polls getState every second by default', () => {
		renderSubject()

		expect(queryRequest('getState').options.refetchInterval).toBe(1000)
	})

	it('stops polling on Pause', async () => {
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getState').options.refetchInterval).toBe(false)
	})

	it("shows a failing read in the section's error indicator", async () => {
		stageQuery(StateMachineClient, 'getState', { error: new Error('machine unreachable') })

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetState: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/machine unreachable/iu)).toBeInTheDocument()
	})
})

describe('StateMachine GetState widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		stageQuery(StateMachineClient, 'getState', { data: runningState })

		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
