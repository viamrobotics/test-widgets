import type { ChatResult } from '@viamrobotics/sdk'

/** One turn of the conversation the Chat widget shows. */
export type ChatTurn =
	| { key: number; role: 'user'; text: string }
	| { key: number; role: 'assistant'; reply: ChatResult; isStreaming: boolean }
