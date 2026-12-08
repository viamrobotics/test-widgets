import { createInFlightGuard, type InFlightGuard } from '#lib/components/in-flight-guard.svelte.js'
import { defineResourceState } from '#lib/resource-widget-state.js'

/** The motion service MoveOnMap calls, and Map reads the plan from, while its field is empty. */
export const DEFAULT_MOTION_NAME = 'builtin'

/** Returns the state the SLAM widgets naming one `partID` and `resourceName` share. */
export const useSlamState = defineResourceState<SlamState>('SLAM', () => ({
	moveOnMap: createInFlightGuard(),
	moveTarget: createMoveTarget(),
}))

interface SlamMoveTarget {
	// The base MoveOnMap moves. Map draws this base's plan.
	baseName: string
	// The motion service MoveOnMap calls. Empty means builtin.
	motionName: string
	// End position X in meters. A map click and the X field both set it.
	destinationX: number | undefined
	// End position Y in meters. A map click and the Y field both set it.
	destinationY: number | undefined
}

interface SlamState {
	// A second Execute while one is in flight is dropped. Stop is in no group.
	moveOnMap: InFlightGuard
	moveTarget: SlamMoveTarget
}

function createMoveTarget(): SlamMoveTarget {
	const target = $state<SlamMoveTarget>({
		baseName: '',
		motionName: '',
		destinationX: undefined,
		destinationY: undefined,
	})

	return target
}
