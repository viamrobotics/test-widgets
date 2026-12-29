import { Code } from '@connectrpc/connect'
import { ChatModelClient, chatModelApi, ChatRole, textMessage } from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

const REPLY_TIME_MS = 10_000
// Long enough for the first piece of a reply and no more than a few after it.
const FIRST_PIECE_MS = 100
const READER_TEXT = 'Hello there'
const DEFAULT_MODEL = 'demo-chat-large'
const OTHER_MODEL = 'demo-chat-mini'
const ADAPTER = 'my-adapter'
const ADAPTER_PATH = '/models/adapters/mine'
const TOKEN_LIMIT = 3

describe('demo chat model', () => {
	let machine: DemoMachine | undefined

	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		machine?.dispose()
		machine = undefined
		vi.useRealTimers()
	})

	function demoChatModel() {
		machine = createDemoMachine()
		return new ChatModelClient(machine.client, demoResourceName('chat-model'))
	}

	async function reply(chatModel: ChatModelClient, model = '', maxTokens?: number) {
		const collected = Array.fromAsync(
			chatModel.chat({
				model,
				messages: [textMessage(ChatRole.USER, READER_TEXT)],
				sampling: { maxTokens },
			})
		)
		// A rejected stream must have a handler before the timers run.
		collected.catch(() => {})
		await vi.advanceTimersByTimeAsync(REPLY_TIME_MS)
		return collected
	}

	async function listedIds(chatModel: ChatModelClient) {
		const models = await chatModel.listModels()
		return models.map((model) => model.id)
	}

	it('streams pieces of a reply that says it is a demo and ends with one finish reason', async () => {
		const chunks = await reply(demoChatModel())

		const text = chunks.map((chunk) => chunk.contentDelta).join('')
		expect(text).toContain('scripted demo, not a real model')
		expect(text).toContain(`"${READER_TEXT}"`)
		expect(chunks.length).toBeGreaterThan(2)
		expect(chunks[0]?.model).toBe(DEFAULT_MODEL)
		expect(
			chunks.filter((chunk) => chunk.finishReason !== chatModelApi.FinishReason.UNSPECIFIED)
		).toEqual([chunks.at(-1)])
		expect(chunks.at(-1)?.finishReason).toBe(chatModelApi.FinishReason.STOP)
		const usage = chunks.at(-1)?.usage
		expect(usage?.promptTokens).toBe(READER_TEXT.split(' ').length)
		expect(usage?.completionTokens).toBe(chunks.length - 1)
		expect(usage?.totalTokens).toBe((usage?.promptTokens ?? 0) + (usage?.completionTokens ?? 0))
		expect(vi.getTimerCount()).toBe(0)
	})

	it('stops at the token limit and says so', async () => {
		const chunks = await reply(demoChatModel(), '', TOKEN_LIMIT)

		expect(chunks.at(-1)?.finishReason).toBe(chatModelApi.FinishReason.LENGTH)
		expect(chunks.at(-1)?.usage?.completionTokens).toBe(TOKEN_LIMIT)
	})

	it('leaves no timer pending after the caller aborts', async () => {
		const abort = new AbortController()
		const stream = demoChatModel().chat(
			{ messages: [textMessage(ChatRole.USER, 'Hello')] },
			{},
			{ signal: abort.signal }
		)
		const first = stream.next()
		await vi.advanceTimersByTimeAsync(FIRST_PIECE_MS)
		await first
		const pending = stream.next()
		const rejected = expect(pending).rejects.toMatchObject({ code: Code.Canceled })
		await vi.advanceTimersByTimeAsync(0)
		expect(vi.getTimerCount()).toBe(1)

		abort.abort()

		expect(vi.getTimerCount()).toBe(0)
		await rejected
	})

	it('lists a loaded adapter under its base model, chats with it, and drops it on unload', async () => {
		const chatModel = demoChatModel()

		await chatModel.loadAdapter(ADAPTER, ADAPTER_PATH)
		const models = await chatModel.listModels()

		expect(models.map((model) => model.id)).toEqual([DEFAULT_MODEL, ADAPTER, OTHER_MODEL])
		expect(models.find((model) => model.id === ADAPTER)).toMatchObject({
			baseModel: DEFAULT_MODEL,
			isDefault: false,
		})
		const chunks = await reply(chatModel, ADAPTER)
		expect(chunks[0]?.model).toBe(ADAPTER)

		await chatModel.unloadAdapter(ADAPTER)

		await expect(listedIds(chatModel)).resolves.toEqual([DEFAULT_MODEL, OTHER_MODEL])
		await expect(reply(chatModel, ADAPTER)).rejects.toMatchObject({ code: Code.NotFound })
	})

	it('rejects a model it does not serve', async () => {
		await expect(reply(demoChatModel(), 'missing')).rejects.toMatchObject({ code: Code.NotFound })
	})

	it('rejects a name that is already taken', async () => {
		const chatModel = demoChatModel()
		await chatModel.loadAdapter(ADAPTER, ADAPTER_PATH)

		const taken = { code: Code.AlreadyExists }
		await expect(chatModel.loadAdapter(ADAPTER, ADAPTER_PATH)).rejects.toMatchObject(taken)
		await expect(chatModel.loadAdapter(OTHER_MODEL, ADAPTER_PATH)).rejects.toMatchObject(taken)
	})

	it('rejects a base model that is unknown or is itself an adapter', async () => {
		const chatModel = demoChatModel()
		await chatModel.loadAdapter(ADAPTER, ADAPTER_PATH)

		const unknown = { code: Code.NotFound }
		await expect(chatModel.loadAdapter('other', ADAPTER_PATH, 'missing')).rejects.toMatchObject(
			unknown
		)
		await expect(chatModel.loadAdapter('other', ADAPTER_PATH, ADAPTER)).rejects.toMatchObject(
			unknown
		)
	})

	it('rejects an adapter without a name or a path', async () => {
		const chatModel = demoChatModel()

		const invalid = { code: Code.InvalidArgument }
		await expect(chatModel.loadAdapter('', ADAPTER_PATH)).rejects.toMatchObject(invalid)
		await expect(chatModel.loadAdapter(ADAPTER, '')).rejects.toMatchObject(invalid)
	})

	it('rejects unloading a name that is not a loaded adapter', async () => {
		const chatModel = demoChatModel()

		const notLoaded = { code: Code.NotFound }
		await expect(chatModel.unloadAdapter('missing')).rejects.toMatchObject(notLoaded)
		await expect(chatModel.unloadAdapter(OTHER_MODEL)).rejects.toMatchObject(notLoaded)
	})
})
