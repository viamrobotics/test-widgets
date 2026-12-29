import { DEMO_PART_ID } from './demo-identity'
import { DEMO_RESOURCES, servedResourceName } from './demo-resources'
import { DemoRobotClient } from './demo-robot-client'

const RESOURCE_NAMESPACE = 'rdk'

/** One in-memory machine: a robot client over fresh demo resources, and the way to stop them. */
export interface DemoMachine {
	/** The part the machine answers as. */
	readonly partID: string
	/** The robot client every resource client on the machine is built on. */
	readonly client: DemoRobotClient
	/** Stops every timer the machine's resources started. */
	readonly dispose: () => void
}

/**
 * Builds a machine with one fresh resource per demo API. Call it on mount, never at module scope,
 * so no state is shared between islands and none exists during SSR.
 */
export function createDemoMachine(): DemoMachine {
	const machineKey = {}
	const resources = [...DEMO_RESOURCES].map(([api, resource]) => ({
		resource,
		name: servedResourceName(api),
		instance: resource.create(machineKey),
	}))

	const client = new DemoRobotClient(
		resources.map(({ resource, name, instance }) => ({
			name: {
				namespace: RESOURCE_NAMESPACE,
				type: resource.type,
				subtype: resource.subtype,
				name,
			},
			service: resource.service,
			serve: instance.serve,
			videoSource: instance.videoSource,
			frame: instance.frame,
		}))
	)

	return {
		partID: DEMO_PART_ID,
		client,
		dispose: () => {
			for (const { instance } of resources) {
				instance.dispose?.()
			}
		},
	}
}
