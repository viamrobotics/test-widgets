import { createContext } from 'svelte'

import type { DemoMachine } from './demo-machine'

const [readDemoMachine, setDemoMachine] = createContext<DemoMachine>()

/** Provides the demo machine to the svelte-sdk hooks below the calling component. */
export function provideDemoMachine(machine: DemoMachine): void {
	setDemoMachine(machine)
}

/**
 * The demo machine an ancestor provided.
 *
 * @throws When no `DemoMachine` island wraps the caller.
 */
export function useDemoMachine(): DemoMachine {
	return readDemoMachine()
}
