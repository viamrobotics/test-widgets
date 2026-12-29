import { render, screen, waitFor, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { stateMachineApi, StateMachineClient } from '@viamrobotics/sdk'
import { statusLine } from '#lib/components/__tests__/fixtures/locators.js'
import { renderInPane } from '#lib/components/__tests__/fixtures/render-in-pane.js'
import {
	mutationCall,
	mutationCalls,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../SendEventWidget.svelte'

const definition = stateMachineApi.GetDefinitionResponse.fromJson({
	initial: 'idle',
	events: ['start', 'stop'],
})

function renderSubject() {
	return render(Subject, { props: { partID: 'test-part', resourceName: 'test-state-machine' } })
}

async function pressEvent(name: string) {
	const button = screen.getByRole('button', { name })
	await userEvent.click(button)
	return button
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('StateMachine SendEvent widget', () => {
	beforeEach(() => {
		stageQuery(StateMachineClient, 'getDefinition', { data: definition })
	})

	it('draws one button per event in the definition', () => {
		renderSubject()

		const buttons = within(screen.getByRole('group', { name: 'Events' })).getAllByRole('button')

		expect(buttons.map((button) => button.textContent.trim())).toEqual(['start', 'stop'])
	})

	it('says so when the definition has no events', () => {
		stageQuery(StateMachineClient, 'getDefinition', {
			data: stateMachineApi.GetDefinitionResponse.fromJson({ initial: 'idle' }),
		})

		renderSubject()

		expect(screen.getByText('No events defined')).toBeInTheDocument()
	})

	it('sends the pressed event alone', async () => {
		renderSubject()

		await pressEvent('start')

		expect(mutationCall('sendEvent').args).toEqual(['start'])
	})

	it('holds every event back while one is in flight', async () => {
		renderSubject()

		await pressEvent('start')
		const stop = await pressEvent('stop')

		expect(mutationCalls()).toHaveLength(1)
		expect(stop).toBeDisabled()
		expect(stop).toHaveAccessibleDescription('Wait for the event in flight to finish.')
	})

	it('announces the new state when the event is handled', async () => {
		renderSubject()
		await pressEvent('start')

		await mutationCall('sendEvent').resolve(
			new stateMachineApi.SendEventResponse({ handled: true, path: ['playing'], seq: 2n })
		)

		await vi.waitFor(() => {
			expect(statusLine()).toHaveTextContent('Now in playing')
		})
	})

	it('announces an ignored event', async () => {
		renderSubject()
		await pressEvent('stop')

		await mutationCall('sendEvent').resolve(
			new stateMachineApi.SendEventResponse({ handled: false, path: ['idle'], seq: 1n })
		)

		await vi.waitFor(() => {
			expect(statusLine()).toHaveTextContent('Ignored in idle')
			expect(statusLine()).not.toHaveClass('text-danger-dark')
		})
	})

	it('announces a failed send', async () => {
		renderSubject()
		await pressEvent('start')

		await mutationCall('sendEvent').reject(new Error('machine unreachable'))

		await vi.waitFor(() => {
			expect(statusLine()).toHaveTextContent('start failed')
			expect(statusLine()).toHaveClass('text-danger-dark')
		})
	})
})

describe('StateMachine SendEvent status in a 320 px pane', () => {
	it('shows a failure whole on the row of the last event', async () => {
		stageQuery(StateMachineClient, 'getDefinition', { data: definition })
		await renderInPane(Subject)
		await pressEvent('start')

		await mutationCall('sendEvent').reject(new Error('refused'))

		await waitFor(() => {
			expect(statusLine()).toHaveTextContent('start failed')
		})

		const line = statusLine().getBoundingClientRect()
		const lastEvent = screen.getByRole('button', { name: 'stop' }).getBoundingClientRect()
		expect(line.left, 'after the last event').toBeGreaterThan(lastEvent.right)
		expect(line.top, 'below the button top').toBeGreaterThanOrEqual(lastEvent.top)
		expect(line.bottom, 'above the button bottom').toBeLessThanOrEqual(lastEvent.bottom)
		expect(statusLine().scrollWidth, 'cut off').toBeLessThanOrEqual(statusLine().clientWidth)
	})
})
