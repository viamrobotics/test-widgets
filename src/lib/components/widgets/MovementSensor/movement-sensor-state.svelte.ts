import { defineResourceState } from '#lib/resource-widget-state.js'
import { untrack } from 'svelte'

/** A read that both its own widget and `PositionMap` draw from one query. */
type MapRead = 'getPosition' | 'getCompassHeading'

interface MovementSensorState {
	// How many mounted widgets poll each read on their own Pause and rate controls. While one
	// does, PositionMap draws from that widget's reads and runs no timer of its own.
	pollingWidgets: Record<MapRead, number>
}

/** Returns the state the movement sensor widgets naming one `partID` and `resourceName` share. */
export const useMovementSensorState = defineResourceState<MovementSensorState>(
	'movement sensor',
	createMovementSensorState
)

/**
 * Makes the calling widget's poll controls set the pace of `read` while it is mounted, so
 * `PositionMap` follows its Pause and adds no requests. Call it during component setup.
 */
export function usePollOwnership(state: () => MovementSensorState, read: MapRead): void {
	$effect(() => {
		const { pollingWidgets } = state()
		// The count is written here, so reading it must not subscribe this effect to it.
		untrack(() => {
			pollingWidgets[read] += 1
		})

		return () => {
			pollingWidgets[read] -= 1
		}
	})
}

function createMovementSensorState(): MovementSensorState {
	const state = $state<MovementSensorState>({
		pollingWidgets: { getPosition: 0, getCompassHeading: 0 },
	})

	return state
}
