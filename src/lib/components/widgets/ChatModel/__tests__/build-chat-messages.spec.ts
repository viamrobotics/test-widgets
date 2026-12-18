import { ChatRole, messageText, newChatResult } from '@viamrobotics/sdk'
import { describe, expect, it } from 'vitest'

import { buildChatMessages } from '../build-chat-messages'

describe('buildChatMessages', () => {
	it('leaves out an empty system prompt', () => {
		const messages = buildChatMessages('  ', [{ key: 0, role: 'user', text: 'hi' }])
		expect(messages.map((message) => message.role)).toStrictEqual([ChatRole.USER])
	})

	it('carries the assistant reply and its tool calls', () => {
		const reply = {
			...newChatResult(),
			content: 'Looking',
			toolCalls: [{ id: 'c1', name: 'search', arguments: '{}' }],
		}
		const messages = buildChatMessages('Be brief', [
			{ key: 0, role: 'user', text: 'hi' },
			{ key: 1, role: 'assistant', reply, isStreaming: false },
		])

		expect(messages.map((message) => message.role)).toStrictEqual([
			ChatRole.SYSTEM,
			ChatRole.USER,
			ChatRole.ASSISTANT,
		])
		expect(messages.map((message) => messageText(message))).toStrictEqual([
			'Be brief',
			'hi',
			'Looking',
		])
		expect(messages[2]?.toolCalls.map((call) => call.name)).toStrictEqual(['search'])
	})
})
