import { screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { ChatFinishReason, chatModelApi, ChatModelClient, messageText } from '@viamrobotics/sdk'
import { expectHeldBack } from '#lib/components/__tests__/fixtures/expect-held-back.js'
import { statusLine, statusText } from '#lib/components/__tests__/fixtures/locators.js'
import { stubClient } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { isWholeOnRowOf } from '../../../__tests__/fixtures/is-whole-on-row-of'
import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../ChatWidget.svelte'

type ChatOptions = Parameters<ChatModelClient['chat']>[0]

interface ChatCall {
	options: ChatOptions
	signal: AbortSignal | undefined
	release: () => void
}

const calls: ChatCall[] = []

function chunk(fields: ConstructorParameters<typeof chatModelApi.ChatResponse>[0]) {
	return new chatModelApi.ChatResponse(fields)
}

function stubChat(
	chunks: chatModelApi.ChatResponse[],
	{ holdBeforeLast = false, failure }: { holdBeforeLast?: boolean; failure?: Error } = {}
) {
	calls.length = 0
	stubClient(ChatModelClient, {
		callOptions: {},
		async *chat(options, _extra, callOptions) {
			let release = () => {}
			const held = new Promise<void>((resolve) => {
				release = resolve
			})
			calls.push({ options, signal: callOptions?.signal, release })
			for (const [index, next] of chunks.entries()) {
				if (holdBeforeLast && index === chunks.length - 1) {
					await held
					callOptions?.signal?.throwIfAborted()
				}
				yield next
			}

			if (failure) throw failure
		},
	})
}

function renderSubject() {
	return renderInPane(Subject, { resourceName: 'test-llm' })
}

async function send(text: string) {
	await userEvent.type(screen.getByRole('textbox', { name: 'Message' }), text)
	await userEvent.click(screen.getByRole('button', { name: 'Send' }))
}

const reply = [
	chunk({ model: 'qwen', contentDelta: 'Hello' }),
	chunk({ contentDelta: ' there' }),
	chunk({
		finishReason: ChatFinishReason.STOP,
		usage: { promptTokens: 9, completionTokens: 2, totalTokens: 11 },
	}),
]

vi.mock(
	'@viamrobotics/svelte-sdk',
	async () => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('ChatModel.Chat', () => {
	it('streams the reply and shows why the model stopped and the tokens it used', async () => {
		stubChat(reply)
		await renderSubject()

		await send('hi')

		expect(await screen.findByText('Hello there')).toBeInTheDocument()
		expect(screen.getByText('9 prompt + 2 reply tokens')).toBeInTheDocument()
		await expect.poll(() => statusLine().textContent).toBe('Finished')
	})

	it('sends the system prompt and earlier turns with each message', async () => {
		stubChat(reply)
		await renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Settings' }))
		await userEvent.type(screen.getByRole('textbox', { name: 'System prompt' }), 'Be brief')
		await send('hi')
		await screen.findByText('Hello there')
		await send('again')

		const messages = calls.at(-1)?.options.messages ?? []
		expect(messages.map((message) => messageText(message))).toStrictEqual([
			'Be brief',
			'hi',
			'Hello there',
			'again',
		])
	})

	it('shows tool calls the model asks for', async () => {
		stubChat([
			chunk({
				toolCallDeltas: [{ index: 0, id: 'c1', name: 'search_mail', argumentsDelta: '{"q":' }],
			}),
			chunk({
				toolCallDeltas: [{ index: 0, argumentsDelta: '"rent"}' }],
				finishReason: ChatFinishReason.TOOL_CALLS,
			}),
		])
		await renderSubject()

		await send('rent?')

		expect(await screen.findByText('search_mail({"q":"rent"})')).toBeInTheDocument()
		await expect.poll(() => statusLine().textContent).toBe('Asked for tools')
	})

	it('holds Send back while the message is empty', async () => {
		stubChat(reply)
		await renderSubject()

		expectHeldBack(screen.getByRole('button', { name: 'Send' }), 'Type a message to send.')
	})

	it('stops the reply in flight', async () => {
		stubChat(reply, { holdBeforeLast: true })
		await renderSubject()

		await send('hi')
		await screen.findByText(/Hello there/u)
		await userEvent.click(screen.getByRole('button', { name: 'Stop' }))
		calls.at(-1)?.release()

		expect(calls.at(-1)?.signal?.aborted).toBe(true)
		await expect.poll(() => statusLine().textContent).toBe('Stopped')
	})

	it('says a send failed, in red, until Clear', async () => {
		stubChat([], { failure: new Error('model unavailable') })
		await renderSubject()

		await send('hi')

		await expect.poll(statusText).toBe('Send failed')
		expect(statusLine()).toHaveClass('text-danger-dark')

		await userEvent.click(screen.getByRole('button', { name: 'Clear' }))

		expect(statusText()).toBe('')
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it('does not draw Stopped as a failure', async () => {
		stubChat(reply, { holdBeforeLast: true })
		await renderSubject()

		await send('hi')
		await screen.findByText(/Hello there/u)
		await userEvent.click(screen.getByRole('button', { name: 'Stop' }))
		calls.at(-1)?.release()

		await expect.poll(statusText).toBe('Stopped')
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it('shows a failure whole on the row of its button', async () => {
		stubChat([], { failure: new Error('model unavailable') })
		await renderSubject()

		await send('hi')
		await expect.poll(statusText).toBe('Send failed')

		const sendButton = screen.getByRole('button', { name: 'Send' })
		const clearButton = screen.getByRole('button', { name: 'Clear' })
		expect(isWholeOnRowOf(statusLine(), sendButton)).toBe(true)
		expect(clearButton.getBoundingClientRect().top).toBe(sendButton.getBoundingClientRect().top)
	})

	it.each([
		[ChatFinishReason.STOP, 'Finished'],
		[ChatFinishReason.LENGTH, 'Hit token limit'],
		[ChatFinishReason.TOOL_CALLS, 'Asked for tools'],
		[ChatFinishReason.CONTENT_FILTER, 'Content filtered'],
	])('shows finish reason %s whole beside the buttons', async (finishReason, text) => {
		stubChat([chunk({ finishReason })])
		await renderSubject()

		await send('hi')
		await expect.poll(statusText).toBe(text)

		expect(isWholeOnRowOf(statusLine(), screen.getByRole('button', { name: 'Send' }))).toBe(true)
	})

	it('clears the conversation', async () => {
		stubChat(reply)
		await renderSubject()

		await send('hi')
		await screen.findByText('Hello there')
		await userEvent.click(screen.getByRole('button', { name: 'Clear' }))

		expect(screen.queryByText('Hello there')).not.toBeInTheDocument()
		expect(screen.getByText('Send a message to start.')).toBeInTheDocument()
	})
})
