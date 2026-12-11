import {
	createHoldCancelSignal,
	type HoldCancelSignal,
} from '#lib/components/hold-cancel-signal.js'
import { createInFlightGuard, type InFlightGuard } from '#lib/components/in-flight-guard.svelte.js'
import { defineResourceState } from '#lib/resource-widget-state.js'

/** Why a gripper control is held back while another call that moves the gripper is in flight. */
export const GRIPPER_BUSY_REASON = 'Wait for the gripper to finish moving.'

/** Returns the state the gripper widgets naming one `partID` and `resourceName` share. */
export const useGripperState = defineResourceState<GripperState>('gripper', () => ({
	motion: createInFlightGuard(),
	holdCancel: createHoldCancelSignal(),
}))

interface GripperState {
	// Open and Grab contradict each other, and an input goal contradicts both. Stop is in no group, so it always sends.
	motion: InFlightGuard
	// Stop raises it, so PercentOpen drops a target not yet sent and nothing moves the gripper after a Stop.
	holdCancel: HoldCancelSignal
}
