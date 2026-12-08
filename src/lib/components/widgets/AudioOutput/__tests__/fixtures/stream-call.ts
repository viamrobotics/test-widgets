import type { AudioOutClient } from '@viamrobotics/sdk'

export interface StreamCall {
	info: Parameters<AudioOutClient['playStream']>[0]
	received: Uint8Array[]
	isEnded: boolean
}
