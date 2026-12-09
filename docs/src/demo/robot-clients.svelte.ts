import { MachineConnectionEvent } from '@viamrobotics/sdk'
import type * as SvelteSdk from '@viamrobotics/svelte-sdk'
import { createContext } from 'svelte'

import type { DemoMachine } from './demo-machine'
import { useDemoMachine } from './demo-machine-context'

interface DemoConnection {
	readonly machine: DemoMachine
	status: MachineConnectionEvent
}

const [readDemoConnection, setDemoConnection] = createContext<DemoConnection>()

function connectionStatusFor(connection: DemoConnection, partID: string) {
	return partID === connection.machine.partID ? connection.status : undefined
}

function clientFor(connection: DemoConnection, partID: string) {
	if (partID !== connection.machine.partID) {
		return undefined
	}
	return connection.status === MachineConnectionEvent.DISCONNECTED
		? undefined
		: connection.machine.client
}

/**
 * Stands in for svelte-sdk's provider of the same name, which `ViamProvider` calls. It ignores the
 * dial configs and serves the demo machine an ancestor `DemoMachine` island provided, already
 * connected.
 */
export const provideRobotClientsContext = (): void => {
	const machine = useDemoMachine()
	let status = $state(MachineConnectionEvent.CONNECTED)

	setDemoConnection({
		machine,
		get status() {
			return status
		},
		set status(next) {
			status = next
		},
	})
}

/** Stands in for svelte-sdk's `usePartIDs`, which lists the parts its machine watchers poll. */
export const usePartIDs = (): { readonly current: string[] } => {
	const connection = readDemoConnection()
	return {
		get current() {
			return [connection.machine.partID]
		},
	}
}

/** Stands in for svelte-sdk's `useConnectionStatus`. Only the demo part reports a status. */
export const useConnectionStatus: typeof SvelteSdk.useConnectionStatus = (partID) => {
	const connection = readDemoConnection()
	return {
		get current() {
			return connectionStatusFor(connection, partID())
		},
	}
}

/** Stands in for svelte-sdk's `useRobotClient`, answering the demo machine's client. */
export const useRobotClient: typeof SvelteSdk.useRobotClient = (partID) => {
	const connection = readDemoConnection()
	return {
		get current() {
			return clientFor(connection, partID())
		},
		get partID() {
			return partID()
		},
	}
}

/**
 * Stands in for svelte-sdk's `useRobotConnection`. Connecting and disconnecting only flip the demo
 * machine's reported status, since nothing is dialed.
 */
export const useRobotConnection: typeof SvelteSdk.useRobotConnection = (partID) => {
	const connection = readDemoConnection()
	return {
		get current() {
			return clientFor(connection, partID())
		},
		get error() {
			return undefined
		},
		get connectionStatus() {
			return connectionStatusFor(connection, partID()) ?? MachineConnectionEvent.DISCONNECTED
		},
		disconnect: async () => {
			connection.status = MachineConnectionEvent.DISCONNECTED
		},
		connect: async () => {
			connection.status = MachineConnectionEvent.CONNECTED
		},
	}
}
