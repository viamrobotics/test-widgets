import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { Struct, taskApi } from '@viamrobotics/sdk'
import { statusLine } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../RunWidget.svelte'

const props = { partID: 'test-part', resourceName: 'test-task' }

function renderSubject() {
	return render(Subject, { props })
}

async function pressRun() {
	const button = screen.getByRole('button', { name: 'Run' })
	await userEvent.click(button)
	return button
}

function sentInput() {
	const [input] = mutationCall('run').args
	if (!(input instanceof Struct)) throw new Error('Run was not sent a Struct')
	return input.toJson()
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Task Run widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('sends one Run with an empty object by default', async () => {
		renderSubject()

		await pressRun()

		expect(mutationCalls()).toHaveLength(1)
		expect(sentInput()).toEqual({})
	})

	it('sends the input the reader typed', async () => {
		localStorage.setItem('task-run-input/test-part/test-task', JSON.stringify('{"square": "e4"}'))
		renderSubject()

		await pressRun()

		expect(sentInput()).toEqual({ square: 'e4' })
	})

	it('ignores a press while a Run is in flight', async () => {
		renderSubject()
		const button = await pressRun()

		await userEvent.click(button)

		expect(mutationCalls()).toHaveLength(1)
		expect(button).toBeDisabled()
		expect(button).toHaveAccessibleDescription('Wait for the run in flight to finish.')
	})

	it('reads the outcome once the Run finishes', async () => {
		renderSubject()
		await pressRun()

		await mutationCall('run').resolve(new taskApi.Result({ outcome: 'done' }))

		await vi.waitFor(() => {
			expect(screen.getByRole('group', { name: 'Outcome' }).textContent.trim()).toBe('done')
		})
	})

	it('prints the output as JSON once the Run finishes', async () => {
		renderSubject()
		await pressRun()

		await mutationCall('run').resolve(
			new taskApi.Result({ outcome: 'done', output: Struct.fromJson({ moved: true }) })
		)

		const output = await screen.findByRole('code')

		expect(JSON.parse(output.textContent)).toEqual({ moved: true })
	})

	it('announces Run finished when the Run succeeds', async () => {
		renderSubject()
		await pressRun()

		await mutationCall('run').resolve(new taskApi.Result({ outcome: 'done' }))

		await vi.waitFor(() => {
			expect(statusLine()).toHaveTextContent('Run finished')
			expect(statusLine()).not.toHaveClass('text-danger-dark')
		})
	})

	it('announces Run failed when the Run fails', async () => {
		renderSubject()
		await pressRun()

		await mutationCall('run').reject(new Error('task unreachable'))

		await vi.waitFor(() => {
			expect(statusLine()).toHaveTextContent('Run failed')
			expect(statusLine()).toHaveClass('text-danger-dark')
		})
	})

	it('sends nothing and says so when the input is not JSON', async () => {
		localStorage.setItem('task-run-input/test-part/test-task', JSON.stringify('{oops'))
		renderSubject()

		await pressRun()

		expect(mutationCalls()).toHaveLength(0)
		expect(statusLine()).toHaveTextContent('Input is not valid JSON')
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})
})
