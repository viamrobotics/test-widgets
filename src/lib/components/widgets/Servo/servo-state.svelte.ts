import {
	createHoldCancelSignal,
	type HoldCancelSignal,
} from '#lib/components/hold-cancel-signal.js'
import {
	createInFlightGuard,
	type InFlightGuard,
	type InFlightOutcome,
} from '#lib/components/in-flight-guard.svelte.js'
import { defineResourceState } from '#lib/resource-widget-state.js'

import { DEFAULT_SERVO_MAX_DEGREES } from './servo-angle-limits'

/** Returns the state the servo widgets naming one `partID` and `resourceName` share. */
export const useServoState = defineResourceState<ServoState>('servo', () => {
	const limits = $state({ userMaxDegrees: DEFAULT_SERVO_MAX_DEGREES })
	const commanded = $state<ServoState['commanded']>({ degrees: undefined })
	return { motion: createInFlightGuard(), limits, commanded, holdCancel: createHoldCancelSignal() }
})

interface ServoState {
	// Stop is in no group, so it always sends.
	motion: InFlightGuard
	// QuickMove's steps and Move's Execute stop here when the servo config gives no maximum.
	limits: { userMaxDegrees: number }
	// QuickMove steps from this, since the polled position can be older than the last Move. A failed Move and Stop clear it.
	commanded: { degrees: number | undefined }
	// Stop raises it, so QuickMove drops a jog target it has not sent.
	holdCancel: HoldCancelSignal
}

/** Records how a Move to `degrees` ended. Every widget that moves the servo calls it. */
export function recordServoMove(
	commanded: ServoState['commanded'],
	degrees: number,
	outcome: InFlightOutcome
) {
	commanded.degrees = outcome === 'succeeded' ? degrees : undefined
}
