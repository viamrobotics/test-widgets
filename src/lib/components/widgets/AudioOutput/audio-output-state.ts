import { createInFlightGuard, type InFlightGuard } from '#lib/components/in-flight-guard.svelte.js'
import { defineResourceState } from '#lib/resource-widget-state.js'

/** Returns the state the audio output widgets naming one `partID` and `resourceName` share. */
export const useAudioOutputState = defineResourceState<AudioOutputState>('audio output', () => ({
	playback: createInFlightGuard(),
}))

interface AudioOutputState {
	// Play and PlayStream share one group, so two clips or streams never talk over each other. GetProperties stays live.
	playback: InFlightGuard
}
