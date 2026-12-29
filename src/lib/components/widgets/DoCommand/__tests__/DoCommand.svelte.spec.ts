import type { ResourceName } from '@viamrobotics/sdk'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { Struct } from '@viamrobotics/sdk'
import {
	executeButton,
	statusLine,
	statusText,
} from '#lib/components/__tests__/fixtures/locators.js'
import { outputEditor } from '#lib/components/__tests__/fixtures/output-editor.js'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { createRawSnippet } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { userEvent as browserUserEvent } from 'vitest/browser'

import type { DoCommandHeaderState } from '../do-command-header'

import { isWholeOnRowOf } from '../../../__tests__/fixtures/is-whole-on-row-of'
import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../DoCommand.svelte'
import { inputEditor } from './fixtures/do-command-input-editor'

const arm = { namespace: 'rdk', type: 'component', subtype: 'arm', name: 'my-arm' }

const ONE_ERROR = 'DoCommand: 1 error, show details'

const NO_ERRORS = 'DoCommand: No errors'

const headerInput = '{"from": "header"}'

const header = createRawSnippet<[DoCommandHeaderState]>((args) => ({
	render: () => `<button type="button">Header input ${args().input}</button>`,
	setup: (element) => {
		function setFromHeader() {
			args().setInput(headerInput)
		}

		element.addEventListener('click', setFromHeader)
		return () => {
			element.removeEventListener('click', setFromHeader)
		}
	},
}))

function executeColumn() {
	const column = statusLine().parentElement?.parentElement
	if (!column) throw new Error('The status line has no column')
	return column
}

function headerButton() {
	return screen.getByRole('button', { name: /^Header input/u })
}

function renderDoCommand(props: { input?: string } = {}) {
	return render(Subject, { partID: 'part-id', resource: arm, ...props })
}

async function failExecute() {
	await userEvent.click(executeButton())
	await mutationCall('doCommand').reject(new Error('command refused'))
}

async function saveInputFromHeader() {
	const { unmount } = render(Subject, { partID: 'part-id', resource: arm, header })
	await userEvent.click(headerButton())
	unmount()
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('DoCommand', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('sends a failed command to the section indicator, not inline', async () => {
		renderDoCommand()

		await failExecute()

		expect(await screen.findByRole('button', { name: ONE_ERROR })).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Copy error' })).not.toBeInTheDocument()
	})

	it('says the command failed', async () => {
		renderDoCommand()

		await failExecute()

		await expect.poll(statusText).toBe('Execute failed')
		expect(screen.getByTestId('status-line')).toHaveClass('text-danger-dark')
	})

	it('sends the parsed input when Execute is pressed', async () => {
		renderDoCommand({ input: '{"a": 1}' })

		await userEvent.click(executeButton())

		expect(mutationCall('doCommand').args).toEqual([Struct.fromJsonString('{"a": 1}')])
	})

	it('writes a successful result to Output as pretty-printed JSON', async () => {
		renderDoCommand()

		await userEvent.click(executeButton())
		await mutationCall('doCommand').resolve({ answer: 'forty-two' })

		await expect.poll(() => outputEditor().textContent).toBe('{  "answer": "forty-two"}')
	})

	it('holds Execute back with the reason while a command is in flight', async () => {
		renderDoCommand()

		await userEvent.click(executeButton())

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(executeButton()).not.toHaveAttribute('aria-busy')
		expect(executeButton()).toHaveAccessibleDescription('Wait for the command in flight to finish.')
	})

	it('sends nothing while a command is in flight', async () => {
		renderDoCommand()
		await userEvent.click(executeButton())

		await userEvent.click(executeButton())

		expect(mutationCalls()).toHaveLength(1)
	})

	it('shows Running command progress only while a command is in flight', async () => {
		renderDoCommand()
		expect(screen.queryByRole('progressbar', { name: 'Running command' })).not.toBeInTheDocument()

		await userEvent.click(executeButton())
		expect(screen.getByRole('progressbar', { name: 'Running command' })).toBeInTheDocument()

		await mutationCall('doCommand').resolve({})
		expect(screen.queryByRole('progressbar', { name: 'Running command' })).not.toBeInTheDocument()
	})

	it('clears the indicator when the command succeeds', async () => {
		renderDoCommand()
		await failExecute()
		await screen.findByRole('button', { name: ONE_ERROR })

		await userEvent.click(executeButton())
		await mutationCall('doCommand').resolve({})

		expect(await screen.findByRole('button', { name: NO_ERRORS })).toBeInTheDocument()
	})

	it('keeps the last output when a later command fails', async () => {
		renderDoCommand()
		await userEvent.click(executeButton())
		await mutationCall('doCommand').resolve({ answer: 'forty-two' })
		await expect.poll(() => outputEditor().textContent).toContain('forty-two')

		await failExecute()

		await screen.findByRole('button', { name: ONE_ERROR })
		expect(outputEditor()).toMatchTextContent('forty-two')
	})

	it('marks the input invalid when it is not JSON', () => {
		renderDoCommand({ input: '{ not json' })

		expect(inputEditor()).toHaveAttribute('aria-invalid', 'true')
	})

	it('does not send an invalid command and reports it on Execute', async () => {
		renderDoCommand({ input: '{ not json' })

		await userEvent.click(executeButton())

		expect(await screen.findByRole('button', { name: ONE_ERROR })).toBeInTheDocument()
		expect(mutationCalls()).toHaveLength(0)
		await expect.poll(statusText).toBe('Execute failed')
		expect(screen.getByTestId('status-line')).not.toHaveClass('text-danger-dark')
	})

	it('leaves valid JSON input unmarked', () => {
		renderDoCommand({ input: '{"a": 1}' })

		expect(inputEditor()).not.toHaveAttribute('aria-invalid')
		expect(inputEditor()).not.toHaveAttribute('aria-describedby')
		expect(screen.queryByText(/Input is not valid JSON/u)).not.toBeInTheDocument()
	})

	it('describes the editor with the JSON error before any Execute, and draws no line for it', () => {
		renderDoCommand({ input: '{ not json' })

		const message = screen.getByText(/Input is not valid JSON/u)
		expect(message).toHaveClass('sr-only')
		expect(inputEditor()).toHaveAttribute('aria-describedby', message.id)
		expect(inputEditor()).toHaveAccessibleDescription(message.textContent.trim())
	})

	it('clears the JSON error and the failed press once the input is fixed', async () => {
		const { rerender } = renderDoCommand({ input: '{ not json' })
		await userEvent.click(executeButton())
		await screen.findByRole('button', { name: ONE_ERROR })

		await rerender({ partID: 'part-id', resource: arm, input: '{"a": 1}' })

		expect(await screen.findByRole('button', { name: NO_ERRORS })).toBeInTheDocument()
		expect(screen.queryByText(/Input is not valid JSON/u)).not.toBeInTheDocument()
		expect(statusText()).toBe('')
		expect(inputEditor()).not.toHaveAttribute('aria-invalid')
	})

	it('does not bring back a fixed JSON failure when the input breaks again', async () => {
		renderDoCommand({ input: '{"a": 1' })
		await userEvent.click(executeButton())
		await screen.findByRole('button', { name: ONE_ERROR })
		await browserUserEvent.click(inputEditor())
		await browserUserEvent.keyboard('{End}}')
		await screen.findByRole('button', { name: NO_ERRORS })

		await browserUserEvent.keyboard('{Backspace}')

		expect(await screen.findByText(/Input is not valid JSON/u)).toBeInTheDocument()
		expect(screen.getByRole('button', { name: NO_ERRORS })).toBeInTheDocument()
		expect(statusText()).toBe('')
	})

	it('explains that an unsupported resource has no DoCommand in the UI', () => {
		render(Subject, {
			partID: 'part-id',
			resource: { namespace: 'rdk', type: 'component', subtype: 'not-a-subtype', name: 'x' },
		})

		expect(screen.getByText(/is not supported in the UI/u)).toBeInTheDocument()
	})

	it('hands its header the input and a way to set it', async () => {
		render(Subject, { partID: 'part-id', resource: arm, input: '{"a": 1}', header })
		expect(screen.getByRole('button', { name: 'Header input {"a": 1}' })).toBeInTheDocument()

		await userEvent.click(headerButton())

		await expect.poll(() => inputEditor().textContent).toBe(headerInput)
	})

	it('restores the input saved for the same part and resource', async () => {
		await saveInputFromHeader()

		renderDoCommand()

		expect(inputEditor()).toHaveTextContent(headerInput)
	})

	it.each([
		['another part', 'other-part', arm],
		['another resource', 'part-id', { ...arm, name: 'other-arm' }],
	])('does not restore the input saved for %s', async (_label, partID, resource) => {
		await saveInputFromHeader()

		render(Subject, { partID, resource })

		expect(inputEditor()).not.toHaveTextContent(headerInput)
	})

	it('shows a bound input in place of the saved one', async () => {
		await saveInputFromHeader()

		renderDoCommand({ input: '{"bound": true}' })

		expect(inputEditor()).toHaveTextContent('{"bound": true}')
	})

	it('keeps the root and the pane within 320 px', async () => {
		const longInput = `{"key": "${'x'.repeat(200)}`
		const { pane, root } = await renderInPane<{ resource: ResourceName; input: string }>(Subject, {
			props: { resource: arm, input: longInput },
		})

		await screen.findByRole('textbox', { name: 'Input' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it('shows a failure whole on the row of its button in a pane narrower than 672 px', async () => {
		await renderInPane<{ resource: ResourceName }>(Subject, { props: { resource: arm } })

		await failExecute()

		await expect.poll(statusText).toBe('Execute failed')
		expect(isWholeOnRowOf(statusLine(), executeButton())).toBe(true)
	})

	it('keeps one column width, with the failure whole under Execute, in a pane wider than 672 px', async () => {
		await renderInPane<{ resource: ResourceName }>(Subject, {
			props: { resource: arm },
			width: 800,
		})

		const widthBefore = executeColumn().getBoundingClientRect().width

		await failExecute()

		await expect.poll(statusText).toBe('Execute failed')
		const line = statusLine()
		expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth)
		expect(line.getBoundingClientRect().top).toBeGreaterThanOrEqual(
			executeButton().getBoundingClientRect().bottom
		)
		expect(executeColumn().getBoundingClientRect().width).toBe(widthBefore)
	})
})
