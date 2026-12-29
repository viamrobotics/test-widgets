<!--
@component
Chats with the model, using `chat`. The person picks a model from `listModels` (or the default), sets an optional system prompt, temperature, and token limit, and sends messages. Each reply streams in as it is generated, with any reasoning and tool calls the model produces, and ends with why the model stopped and the tokens it used. Stop aborts the reply in flight, and Clear starts a new conversation. Send is held back while the message is empty or a reply is streaming. It changes nothing on the machine, so it joins no conflict group. It takes no config props.
-->
<script lang="ts">
	import type { ChatModelClient as ChatModelClientType } from '@viamrobotics/sdk'

	import { Folder, NumberField, Select, TextField } from '@viamrobotics/prime-controls'
	import { ChatModelClient, mergeChatChunk, newChatResult } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { toError } from '#lib/to-error.js'

	import type { ChatTurn } from './chat-turn'

	import { buildChatMessages } from './build-chat-messages'
	import { describeFinishReason } from './describe-finish-reason'
	import { isModelList } from './list-models-response'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const DEFAULT_MODEL = ''
	const STREAMING_REASON = 'Wait for the reply to finish, or stop it.'

	const client = createResourceClient<ChatModelClientType>(
		ChatModelClient,
		() => partID,
		() => resourceName
	)

	const modelsQuery = createResourceQuery(client, 'listModels', () => ({ refetchInterval: false }))

	const modelItems = $derived.by(() => {
		const data: unknown = modelsQuery.data
		const models = isModelList(data) ? data : []
		return [
			{ value: DEFAULT_MODEL, label: 'Default model' },
			...models.map((model) => ({ value: model.id, label: model.id })),
		]
	})

	let model = $state(DEFAULT_MODEL)
	let systemPrompt = $state('')
	let temperature = $state<number>()
	let maxTokens = $state<number>()
	let draft = $state('')
	let turns = $state<ChatTurn[]>([])
	let nextKey = 0
	let controller = $state.raw<AbortController>()
	let chatError = $state<Error | null>(null)
	let status = $state.raw<{ text: string; isFailure?: boolean }>({ text: '' })

	const chatState = {
		get error() {
			return chatError
		},
	}

	const isStreaming = $derived(controller !== undefined)

	const sendBlockedReason = $derived.by(() => {
		if (isStreaming) return STREAMING_REASON
		if (draft.trim() === '') return 'Type a message to send.'
		return client.current === undefined ? 'The chat model is not connected.' : undefined
	})

	const stopBlockedReason = $derived(isStreaming ? undefined : 'No reply is streaming.')
	const clearBlockedReason = $derived.by(() => {
		if (isStreaming) return STREAMING_REASON
		return turns.length === 0 ? 'The conversation is empty.' : undefined
	})

	async function send() {
		const llm = client.current
		if (llm === undefined || sendBlockedReason !== undefined) return

		turns.push({ key: nextKey++, role: 'user', text: draft.trim() })
		draft = ''
		const messages = buildChatMessages(systemPrompt, turns)
		const assistant: ChatTurn = {
			key: nextKey++,
			role: 'assistant',
			reply: newChatResult(),
			isStreaming: true,
		}
		turns.push(assistant)
		const live = turns.at(-1)
		if (live?.role !== 'assistant') return

		const current = new AbortController()
		controller = current
		chatError = null
		status = { text: 'Generating' }

		try {
			const stream = llm.chat(
				{
					model,
					messages,
					sampling: { temperature, maxTokens },
				},
				{},
				{ ...llm.callOptions, signal: current.signal }
			)
			for await (const chunk of stream) {
				mergeChatChunk(live.reply, chunk)
			}
			status = { text: describeFinishReason(live.reply.finishReason) ?? 'Finished' }
		} catch (error) {
			if (current.signal.aborted) {
				status = { text: 'Stopped' }
			} else {
				chatError = toError(error)
				status = { text: 'Send failed', isFailure: true }
			}
		} finally {
			live.isStreaming = false
			if (controller === current) controller = undefined
		}
	}

	function stop() {
		if (stopBlockedReason !== undefined) return
		controller?.abort()
	}

	function clear() {
		if (clearBlockedReason !== undefined) return
		turns = []
		chatError = null
		status = { text: '' }
	}

	function onDraftKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter' && !event.shiftKey) {
			event.preventDefault()
			void send()
		}
	}

	function usageText(turn: Extract<ChatTurn, { role: 'assistant' }>): string | undefined {
		const usage = turn.reply.usage
		if (usage === undefined) return undefined
		return `${usage.promptTokens} prompt + ${usage.completionTokens} reply tokens`
	}

	$effect(() => {
		void partID
		void resourceName
		return () => controller?.abort()
	})
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="Chat"
	api={ResourceTriplets.ChatModel}
	queries={[modelsQuery]}
	mutations={[chatState]}
>
	<Select
		bind:value={model}
		label="Model"
		items={modelItems}
	/>
	<Folder
		title="Settings"
		open={false}
	>
		<div class="flex min-w-0 flex-col gap-2">
			<TextField
				bind:value={systemPrompt}
				label="System prompt"
				placeholder="None"
			/>
			<NumberField
				bind:value={temperature}
				label="Temperature"
				min={0}
				max={2}
				step={0.1}
				clearable
			/>
			<NumberField
				bind:value={maxTokens}
				label="Max tokens"
				min={1}
				step={1}
				clearable
			/>
		</div>
	</Folder>

	<div
		class="border-light flex max-h-96 min-h-24 flex-col gap-2 overflow-y-auto border p-2"
		aria-live="polite"
		role="log"
		aria-label="Conversation"
	>
		{#if turns.length === 0}
			<p class="text-subtle-2 text-xs">Send a message to start.</p>
		{/if}
		{#each turns as turn (turn.key)}
			{#if turn.role === 'user'}
				<div class="bg-light self-end px-2 py-1 text-xs whitespace-pre-wrap">{turn.text}</div>
			{:else}
				<div class="flex min-w-0 flex-col gap-1 self-start text-xs">
					{#if turn.reply.reasoning !== ''}
						<p class="text-subtle-2 whitespace-pre-wrap italic">{turn.reply.reasoning}</p>
					{/if}
					{#if turn.reply.content !== '' || turn.isStreaming}
						<p class="text-default whitespace-pre-wrap">
							{turn.reply.content}{turn.isStreaming ? '▍' : ''}
						</p>
					{/if}
					{#each turn.reply.toolCalls as call, index (index)}
						<p class="font-roboto-mono text-subtle-1 wrap-anywhere">
							{call.name}({call.arguments})
						</p>
					{/each}
					{#if !turn.isStreaming && usageText(turn) !== undefined}
						<p class="text-subtle-2">{usageText(turn)}</p>
					{/if}
				</div>
			{/if}
		{/each}
	</div>

	<TextField
		bind:value={draft}
		label="Message"
		placeholder="Ask something"
		onkeydown={onDraftKeydown}
	/>
	<div class="flex items-center gap-2">
		<div class="min-w-0 flex-1">
			<StatusLine
				text={status.text}
				isFailure={status.isFailure}
			/>
		</div>
		<HeldBack reason={sendBlockedReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={send}
				>
					Send
				</button>
			{/snippet}
		</HeldBack>
		<HeldBack reason={stopBlockedReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-danger button-outline button-compact"
					type="button"
					{...heldBack}
					onclick={stop}
				>
					Stop
				</button>
			{/snippet}
		</HeldBack>
		<HeldBack reason={clearBlockedReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-compact"
					type="button"
					{...heldBack}
					onclick={clear}
				>
					Clear
				</button>
			{/snippet}
		</HeldBack>
	</div>
</ApiSection>
