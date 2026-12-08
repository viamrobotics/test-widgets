import { createInFlightGuard, type InFlightGuard } from '#lib/components/in-flight-guard.svelte.js'
import { defineResourceState } from '#lib/resource-widget-state.js'

/** Why a base control is held back while another call that moves the base is in flight. */
export const BASE_BUSY_REASON = 'Wait for the base to finish its current move.'

/** Returns the state the base widgets naming one `partID` and `resourceName` share. */
export const useBaseState = defineResourceState<BaseState>('base', () => ({
	motion: createInFlightGuard(),
}))

interface BaseState {
	// Every call that commands the base's motion shares this group, so each replaces or contradicts the
	// others. A zero power from QuickMove's release and Stop are in no group and always send.
	motion: InFlightGuard
}
