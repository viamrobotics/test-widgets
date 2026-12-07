import { createInFlightGuard, type InFlightGuard } from '#lib/components/in-flight-guard.svelte.js'
import { defineResourceState } from '#lib/resource-widget-state.js'

/** Returns the state the motor widgets naming one `partID` and `resourceName` share. */
export const useMotorState = defineResourceState<MotorState>('motor', () => ({
	motion: createInFlightGuard(),
}))

interface MotorState {
	// Every call that commands the motor's motion shares this group, so a re-zero mid-GoTo joins it. Stop
	// is in no group and always sends.
	motion: InFlightGuard
}
