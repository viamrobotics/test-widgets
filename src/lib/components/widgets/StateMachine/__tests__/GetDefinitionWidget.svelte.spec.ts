import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { stateMachineApi, StateMachineClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetDefinitionWidget.svelte'

const definition = stateMachineApi.GetDefinitionResponse.fromJson({
	initial: 'idle',
	events: ['start', 'stop'],
	states: [{ path: ['idle'] }, { path: ['playing'], task: 'play' }],
})

function renderSubject() {
	return render(Subject, { props: { partID: 'test-part', resourceName: 'test-state-machine' } })
}

function readout(label: string) {
	return screen.getByRole('group', { name: label }).textContent.trim()
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('StateMachine GetDefinition widget', () => {
	beforeEach(() => {
		stageQuery(StateMachineClient, 'getDefinition', { data: definition })
	})

	it('reads the initial state, the state count, and the events', () => {
		renderSubject()

		expect(readout('Initial')).toBe('idle')
		expect(readout('States')).toBe('2')
		expect(readout('Events')).toBe('start, stop')
	})

	it('prints the definition as JSON', () => {
		renderSubject()

		expect(JSON.parse(screen.getByRole('code').textContent)).toMatchObject({
			initial: 'idle',
			events: ['start', 'stop'],
			states: [{ path: ['idle'] }, { path: ['playing'], task: 'play' }],
		})
	})

	it('reads the definition once instead of polling', () => {
		renderSubject()

		expect(queryRequest('getDefinition').options.refetchInterval).toBe(false)
	})

	it('reads the definition again on Refresh', async () => {
		renderSubject()
		const fetchesBefore = queryRequest('getDefinition').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getDefinition').fetches).toBe(fetchesBefore + 1)
	})
})
