import { createInFlightGuard, type InFlightGuard } from '#lib/components/in-flight-guard.svelte.js'
import { defineResourceState } from '#lib/resource-widget-state.js'

/** Returns the state the board widgets naming one `partID` and `resourceName` share. */
export const useBoardState = defineResourceState<BoardState>('board', () => ({
	pinGuard: createGuardsByTarget(),
	analogWriterGuard: createGuardsByTarget(),
	powerMode: createInFlightGuard(),
}))

interface BoardState {
	powerMode: InFlightGuard
	// Guards every write to one GPIO pin, and a GPIO level read since it reopens the line. Another pin
	// uses its own guard. Duty cycle and frequency reads come from stored state and join no group.
	pinGuard: (pin: string) => InFlightGuard
	// Guards every write to one analog writer. Another writer uses its own guard.
	analogWriterGuard: (name: string) => InFlightGuard
}

// Makes a target's guard on its first use. A pin or writer name is matched after trimming, as the
// widgets send it.
function createGuardsByTarget(): (target: string) => InFlightGuard {
	const guards = new Map<string, InFlightGuard>()
	return (target) => {
		const key = target.trim()
		let guard = guards.get(key)
		if (!guard) {
			guard = createInFlightGuard()
			guards.set(key, guard)
		}

		return guard
	}
}
