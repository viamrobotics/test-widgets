import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { Struct, taskApi } from '@viamrobotics/sdk'
import { statusLine } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { userEvent as browserUserEvent } from 'vitest/browser'

import { isWholeOnRowOf } from '../../../__tests__/fixtures/is-whole-on-row-of'
import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../RunWidget.svelte'

const props = { partID: 'test-part', resourceName: 'test-task' }

const ONE_ERROR = 'Run: 1 error, show details'

const NO_ERRORS = 'Run: No errors'

function storeInput(text: string) {
	localStorage.setItem('task-run-input/test-part/test-task', JSON.stringify(text))
}

function inputEditor() {
	return screen.getByRole('textbox', { name: 'Input' })
}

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

	it('sends nothing and says Run failed when the input is not JSON', async () => {
		storeInput('{oops')
		renderSubject()

		await pressRun()

		expect(mutationCalls()).toHaveLength(0)
		expect(statusLine()).toHaveTextContent('Run failed')
		expect(statusLine()).not.toHaveClass('text-danger-dark')
		expect(screen.getByRole('button', { name: ONE_ERROR })).toBeInTheDocument()
	})

	it('describes the editor with the JSON error before any Run, and draws no line for it', () => {
		storeInput('{oops')

		renderSubject()

		const message = screen.getByText(/Input is not valid JSON/u)
		expect(message).toHaveClass('sr-only')
		expect(inputEditor()).toHaveAttribute('aria-invalid', 'true')
		expect(inputEditor()).toHaveAttribute('aria-describedby', message.id)
		expect(screen.getByRole('button', { name: NO_ERRORS })).toBeInTheDocument()
	})

	it('clears the failed press once the input parses', async () => {
		storeInput('{"a": 1')
		renderSubject()
		await pressRun()
		await screen.findByRole('button', { name: ONE_ERROR })

		await browserUserEvent.click(inputEditor())
		await browserUserEvent.keyboard('{End}}')

		expect(await screen.findByRole('button', { name: NO_ERRORS })).toBeInTheDocument()
		expect(statusLine().textContent.trim()).toBe('')
		expect(inputEditor()).not.toHaveAttribute('aria-invalid')
	})

	it('shows a failure whole on the row of its button', async () => {
		await renderInPane(Subject, { resourceName: props.resourceName })
		const button = await pressRun()

		await mutationCall('run').reject(new Error('task unreachable'))

		await vi.waitFor(() => {
			expect(statusLine()).toHaveTextContent('Run failed')
		})

		expect(isWholeOnRowOf(statusLine(), button)).toBe(true)
	})

	it('shows only the parse error when a press is refused after a failed run', async () => {
		renderSubject()
		await pressRun()
		await mutationCall('run').reject(new Error('not responding'))
		expect(await screen.findByRole('button', { name: ONE_ERROR })).toBeInTheDocument()

		await userEvent.click(inputEditor())
		await browserUserEvent.keyboard('x')
		await pressRun()

		expect(mutationCalls('run')).toHaveLength(1)
		expect(screen.getByRole('button', { name: ONE_ERROR })).toBeInTheDocument()
	})
})
