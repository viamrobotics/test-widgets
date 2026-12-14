import { render, screen, within } from '@testing-library/svelte'
import { stateMachineApi, StateMachineClient, Timestamp } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetHistoryWidget.svelte'

const job = new stateMachineApi.JobHistory({
	jobId: 'job-7',
	startedAt: Timestamp.fromDate(new Date(2026, 0, 1, 12, 30, 15)),
	transitions: [
		stateMachineApi.Transition.fromJson({
			fromPath: [],
			toPath: ['idle'],
			trigger: '',
			source: 'TRANSITION_SOURCE_INITIAL',
			seq: '0',
		}),
		stateMachineApi.Transition.fromJson({
			fromPath: ['idle'],
			toPath: ['playing', 'wait-human-move'],
			trigger: 'start',
			source: 'TRANSITION_SOURCE_EVENT',
			seq: '1',
			taskResult: { outcome: 'done' },
		}),
	],
})

function renderSubject() {
	return render(Subject, { props: { partID: 'test-part', resourceName: 'test-state-machine' } })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('StateMachine GetHistory widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(StateMachineClient, 'getHistory', { data: [job] })
	})

	it('asks for the last five jobs', () => {
		renderSubject()

		expect(queryRequest('getHistory').args).toEqual([{ limit: 5 }])
	})

	it('lists the transitions newest first with seq, trigger, path, and outcome', () => {
		renderSubject()

		const items = within(
			screen.getByRole('list', { name: 'Transitions of job job-7' })
		).getAllByRole('listitem')

		expect(items.map((item) => item.textContent.replaceAll(/\s+/gu, ' ').trim())).toEqual([
			'1 start idle to playing.wait-human-move done',
			'0 - - to idle',
		])
	})

	it('says so when there are no jobs', () => {
		stageQuery(StateMachineClient, 'getHistory', { data: [] })

		renderSubject()

		expect(screen.getByText('No jobs yet')).toBeInTheDocument()
	})

	it('polls getHistory every 5 seconds by default', () => {
		renderSubject()

		expect(queryRequest('getHistory').options.refetchInterval).toBe(5000)
	})
})
