import {
	createHoldCancelSignal,
	type HoldCancelSignal,
} from '#lib/components/hold-cancel-signal.js'
import { createInFlightGuard, type InFlightGuard } from '#lib/components/in-flight-guard.svelte.js'
import { defineResourceState } from '#lib/resource-widget-state.js'

/** Returns the state the gantry widgets naming one `partID` and `resourceName` share. */
export const useGantryState = defineResourceState<GantryState>('gantry', () => ({
	motion: createInFlightGuard(),
	holdCancel: createHoldCancelSignal(),
	homing: createGantryHoming(),
}))

interface GantryHoming {
	isHoming: boolean
	// The status line text for the motion group while Home holds it. Empty otherwise.
	busyStatus: string
}

interface GantryState {
	// Stop is in no group, so it always sends.
	motion: InFlightGuard
	// Stop raises it, and QuickMove ends any hold in progress on it.
	holdCancel: HoldCancelSignal
	// Home writes it. QuickMove reads it.
	homing: GantryHoming
}

function createGantryHoming(): GantryHoming {
	const homing = $state<GantryHoming>({ isHoming: false, busyStatus: '' })
	return homing
}
