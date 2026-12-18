import { ChatFinishReason } from '@viamrobotics/sdk'

/** Says in words why the model stopped, or undefined while it has not. */
export function describeFinishReason(reason: ChatFinishReason | undefined): string | undefined {
	switch (reason) {
		case ChatFinishReason.STOP: {
			return 'Finished'
		}
		case ChatFinishReason.LENGTH: {
			return 'Cut off at the token limit'
		}
		case ChatFinishReason.TOOL_CALLS: {
			return 'Asked to call tools'
		}
		case ChatFinishReason.CONTENT_FILTER: {
			return 'Withheld by a content filter'
		}
		default: {
			return undefined
		}
	}
}
