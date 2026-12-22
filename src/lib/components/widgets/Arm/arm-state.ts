import {
	createHoldCancelSignal,
	type HoldCancelSignal,
} from '#lib/components/hold-cancel-signal.js'
import { createInFlightGuard, type InFlightGuard } from '#lib/components/in-flight-guard.svelte.js'
import { defineResourceState } from '#lib/resource-widget-state.js'

import { type ArmJogSteps, createArmJogSteps } from './arm-jog-steps.svelte'

/** Returns the state the arm widgets naming one `partID` and `resourceName` share. */
export const useArmState = defineResourceState<ArmState>('arm', () => ({
	motion: createInFlightGuard(),
	manualMode: createInFlightGuard(),
	jogSteps: createArmJogSteps(),
	holdCancel: createHoldCancelSignal(),
}))

interface ArmState {
	// Stop is in no group, so it always sends.
	motion: InFlightGuard
	// ManualMode's Enter and Exit, and SetManualMode's Execute.
	manualMode: InFlightGuard
	// The step sizes Jog and Joints both read at each press.
	jogSteps: ArmJogSteps
	// Stop raises it. Jog, Joints, and MoveToJointPositions end any hold in progress on it.
	holdCancel: HoldCancelSignal
}
