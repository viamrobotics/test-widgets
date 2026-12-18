import { chatModelApi, ChatRole, textMessage } from '@viamrobotics/sdk'

import type { ChatTurn } from './chat-turn'

/** Turns the system prompt and the turns so far into the messages a Chat request sends. */
export function buildChatMessages(systemPrompt: string, turns: ChatTurn[]) {
	const messages = systemPrompt.trim() === '' ? [] : [textMessage(ChatRole.SYSTEM, systemPrompt)]
	for (const turn of turns) {
		if (turn.role === 'user') {
			messages.push(textMessage(ChatRole.USER, turn.text))
			continue
		}

		const assistant = textMessage(ChatRole.ASSISTANT, turn.reply.content)
		assistant.toolCalls = turn.reply.toolCalls.map((call) => new chatModelApi.ToolCall(call))
		messages.push(assistant)
	}

	return messages
}
