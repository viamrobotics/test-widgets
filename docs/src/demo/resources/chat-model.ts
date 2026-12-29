import type { PartialMessage } from '@bufbuild/protobuf'
import type { ChatModelService } from '@viamrobotics/sdk/dist/gen/service/chatmodel/v1/chatmodel_connect'

import { Code, ConnectError, type HandlerContext } from '@connectrpc/connect'
import { chatModelApi } from '@viamrobotics/sdk'

import { defineDemoResource } from '../demo-resource'

type BaseModel = PartialMessage<chatModelApi.ModelInfo> & { readonly id: string }

const DEFAULT_MODEL_ID = 'demo-chat-large'

/** The made-up models the service starts with, by id. */
const BASE_MODELS: ReadonlyMap<string, BaseModel> = new Map(
	[
		{
			id: DEFAULT_MODEL_ID,
			contextLength: 32_768,
			supportsTools: true,
			supportsImages: true,
			isDefault: true,
		},
		{ id: 'demo-chat-mini', contextLength: 4096, supportsReasoning: true },
	].map((model) => [model.id, model])
)

/** How long the reply waits before each piece, so it takes a couple of seconds to stream. */
const PIECE_PERIOD_MS = 80

/** The most of the reader's message the reply repeats, in characters. */
const QUOTE_LIMIT = 80

/** A word with the space after it. The demo counts each as one token. */
const PIECE_PATTERN = /\S+\s*/gu

function splitIntoPieces(text: string): string[] {
	return text.match(PIECE_PATTERN) ?? []
}

function messageText(message: chatModelApi.Message): string {
	return message.content
		.map(({ part }) => (part.case === 'text' ? part.value : ''))
		.join(' ')
		.trim()
}

function quoteOf(text: string): string {
	return text.length > QUOTE_LIMIT ? `${text.slice(0, QUOTE_LIMIT)}...` : text
}

function scriptedReply(messages: readonly chatModelApi.Message[]): string {
	const sent = messages.findLast((message) => message.role === chatModelApi.Role.USER)
	const sentText = sent === undefined ? '' : messageText(sent)
	const mention = sentText === '' ? '' : ` You sent "${quoteOf(sentText)}".`
	return `This is a scripted demo, not a real model.${mention} On a real machine, the chat model service would generate its answer here and stream it back piece by piece, just like this one. Press Stop while a reply is streaming to end it early.`
}

/**
 * Waits before the next piece of a reply.
 *
 * @returns `false` when the signal aborts first, so the stream ends.
 */
function waitForPiece(signal: AbortSignal): Promise<boolean> {
	return new Promise((resolve) => {
		if (signal.aborted) {
			resolve(false)
			return
		}
		const timeout = setTimeout(() => {
			signal.removeEventListener('abort', onAbort)
			resolve(true)
		}, PIECE_PERIOD_MS)
		function onAbort(): void {
			clearTimeout(timeout)
			resolve(false)
		}
		signal.addEventListener('abort', onAbort, { once: true })
	})
}

/**
 * The demo chat model. `Chat` streams a scripted reply word by word, cut short at the request's
 * token limit, until the caller aborts or the machine is disposed. It serves two made-up base
 * models and whatever adapters are loaded onto them. An adapter's weights are never read.
 */
export const demoResource = defineDemoResource<typeof ChatModelService>({
	type: 'service',
	subtype: 'chat_model',
	service: 'viam.service.chatmodel.v1.ChatModelService',
	create: () => {
		const disposal = new AbortController()
		/** The base model of each loaded adapter, by adapter name. */
		const adapters = new Map<string, string>()

		function requireModel(requested: string): string {
			const id = requested === '' ? DEFAULT_MODEL_ID : requested
			if (!BASE_MODELS.has(id) && !adapters.has(id)) {
				throw new ConnectError(`unknown model "${id}"`, Code.NotFound)
			}
			return id
		}

		function listModels(): PartialMessage<chatModelApi.ModelInfo>[] {
			return [...BASE_MODELS.values()].flatMap((base) => [
				base,
				...[...adapters]
					.filter(([, baseId]) => baseId === base.id)
					.map(([id]) => ({ ...base, id, baseModel: base.id, isDefault: false })),
			])
		}

		async function* chat(request: chatModelApi.ChatRequest, context: HandlerContext) {
			const model = requireModel(request.model)
			const signal = AbortSignal.any([context.signal, disposal.signal])
			const pieces = splitIntoPieces(scriptedReply(request.messages))
			const replyPieces = pieces.slice(0, request.sampling?.maxTokens ?? pieces.length)

			for (const [index, contentDelta] of replyPieces.entries()) {
				if (!(await waitForPiece(signal))) {
					return
				}
				yield { model: index === 0 ? model : '', contentDelta }
			}

			const promptTokens = request.messages.flatMap((message) =>
				splitIntoPieces(messageText(message))
			).length
			const completionTokens = replyPieces.length
			yield {
				finishReason:
					completionTokens < pieces.length
						? chatModelApi.FinishReason.LENGTH
						: chatModelApi.FinishReason.STOP,
				usage: {
					promptTokens,
					completionTokens,
					totalTokens: promptTokens + completionTokens,
				},
			}
		}

		return {
			handlers: {
				chat,
				listModels: () => ({ models: listModels() }),
				loadAdapter: ({ adapterName, path, baseModel }) => {
					if (adapterName === '' || path === '') {
						throw new ConnectError('an adapter needs a name and a path', Code.InvalidArgument)
					}
					if (BASE_MODELS.has(adapterName) || adapters.has(adapterName)) {
						throw new ConnectError(`model "${adapterName}" already exists`, Code.AlreadyExists)
					}
					const baseId = baseModel === '' ? DEFAULT_MODEL_ID : baseModel
					if (!BASE_MODELS.has(baseId)) {
						throw new ConnectError(`unknown base model "${baseId}"`, Code.NotFound)
					}
					adapters.set(adapterName, baseId)
					return {}
				},
				unloadAdapter: ({ adapterName }) => {
					if (!adapters.delete(adapterName)) {
						throw new ConnectError(`no loaded adapter "${adapterName}"`, Code.NotFound)
					}
					return {}
				},
			},
			dispose: () => {
				disposal.abort()
			},
		}
	},
})
