import { ChatFinishReason } from '@viamrobotics/sdk'

/** Says in words why the model stopped, or undefined while it has not. */
export function describeFinishReason(reason: ChatFinishReason | undefined): string | undefined {
	switch (reason) {
		case ChatFinishReason.STOP: {
			return 'Finished'
		}
		case ChatFinishReason.LENGTH: {
			return 'Hit token limit'
		}
		case ChatFinishReason.TOOL_CALLS: {
			return 'Asked for tools'
		}
		case ChatFinishReason.CONTENT_FILTER: {
			return 'Content filtered'
		}
		default: {
			return undefined
		}
	}
}
