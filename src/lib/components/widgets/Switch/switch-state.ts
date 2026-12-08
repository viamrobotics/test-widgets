import { createInFlightGuard, type InFlightGuard } from '#lib/components/in-flight-guard.svelte.js'
import { defineResourceState } from '#lib/resource-widget-state.js'

/** Returns the state the switch widgets naming one `partID` and `resourceName` share. */
export const useSwitchState = defineResourceState<SwitchState>('switch', () => ({
	position: createInFlightGuard(),
}))

interface SwitchState {
	// Two position picks in flight would contradict each other, so they share one group. The queries stay live.
	position: InFlightGuard
}
