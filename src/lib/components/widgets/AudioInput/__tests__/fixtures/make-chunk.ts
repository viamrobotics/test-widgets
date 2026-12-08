import type { AudioChunk } from '@viamrobotics/sdk'

/** An audio chunk of `audioData` with zeroed timing, overridden by `overrides`. */
export function makeChunk(audioData: Uint8Array, overrides: Partial<AudioChunk> = {}): AudioChunk {
	return {
		audioData,
		startTimeNs: 0n,
		endTimeNs: 0n,
		sequence: 0,
		requestID: '',
		...overrides,
	}
}
