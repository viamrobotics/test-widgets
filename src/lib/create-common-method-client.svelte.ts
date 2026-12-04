import { MachineConnectionEvent, MLModelClient, ResourceName } from '@viamrobotics/sdk'
import {
	type ResourceClientContext,
	useConnectionStatus,
	useRobotClient,
} from '@viamrobotics/svelte-sdk'
import { clientForResource, clientMap } from '#lib/client-map.js'

/** Every client the UI holds that answers DoCommand and GetStatus. ML model's answers neither. */
type CommonMethodClient = InstanceType<
	Exclude<(typeof clientMap)[keyof typeof clientMap], typeof MLModelClient>
>

/**
 * The resource's own client, for the methods every resource API shares. Undefined until the machine
 * connects, and for a resource whose client is ML model's or unknown to the UI.
 */
export const createCommonMethodClient = (
	resource: () => ResourceName,
	partID: () => string,
	resourceName: () => string
): ResourceClientContext<CommonMethodClient> => {
	const robotClient = useRobotClient(partID)
	const connectionStatus = useConnectionStatus(partID)

	const resourceClient = $derived.by(() => {
		if (!robotClient.current) return
		if (connectionStatus.current !== MachineConnectionEvent.CONNECTED) return

		const constructor = clientForResource(resource())
		if (!constructor) return
		if (constructor === MLModelClient) return

		const nextClient = new constructor(robotClient.current, resourceName()) as CommonMethodClient
		// PartIDs are used to invalidate queries for this client
		;(nextClient as typeof nextClient & { partID: string }).partID = partID()

		return nextClient
	})

	return {
		get current() {
			return resourceClient
		},
		get partID() {
			return partID()
		},
		get name() {
			return resourceName()
		},
	}
}
