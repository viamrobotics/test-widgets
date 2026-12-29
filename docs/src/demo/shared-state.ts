/**
 * Declares state that several demo resources of one machine share, such as the arm that both the
 * arm and the motion service move. The returned function builds the state on the first call for a
 * machine and answers the same one on every later call.
 *
 * @param create Builds fresh state for one machine.
 */
export function defineSharedState<TState extends object>(
	create: () => TState
): (machineKey: object) => TState {
	const states = new WeakMap<object, TState>()

	return (machineKey) => {
		const existing = states.get(machineKey)
		if (existing !== undefined) {
			return existing
		}
		const state = create()
		states.set(machineKey, state)
		return state
	}
}
