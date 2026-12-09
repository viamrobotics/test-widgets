import { type Client, createClient, createRouterTransport } from '@connectrpc/connect'
import { type ResourceName, RobotClient, robotApi } from '@viamrobotics/sdk'

import type { DemoResourceInstance, DemoServiceType } from './demo-resource'

const DEMO_CONFIG_REVISION = 'demo'

/** One resource a demo robot client serves. */
interface DemoServedResource {
	/** The resource's name, as `resourceNames` reports it. */
	readonly name: ResourceName
	/** The full name of the gRPC service it answers. */
	readonly service: string
	/** Registers the resource's handlers on the router for that service. */
	readonly serve: DemoResourceInstance['serve']
}

/**
 * A `RobotClient` that never dials. Resource clients built on it talk to an in-memory connect
 * router, so the SDK's own clients serialize every request and response as they would over the
 * wire. It reports a running machine with every served resource ready.
 */
export class DemoRobotClient extends RobotClient {
	readonly #resources: readonly DemoServedResource[]

	constructor(resources: readonly DemoServedResource[]) {
		super()
		this.#resources = resources
	}

	override createServiceClient<TService extends DemoServiceType>(
		service: TService
	): Client<TService> {
		const served = this.#resources.find((resource) => resource.service === service.typeName)
		// With no demo resource for the service, the router answers every call `unimplemented`.
		const transport = createRouterTransport((router) => served?.serve(router, service))
		return createClient(service, transport)
	}

	override async resourceNames(): Promise<ResourceName[]> {
		return this.#resources.map(({ name }) => name)
	}

	override async getMachineStatus(): Promise<robotApi.GetMachineStatusResponse> {
		return new robotApi.GetMachineStatusResponse({
			state: robotApi.GetMachineStatusResponse_State.RUNNING,
			config: { revision: DEMO_CONFIG_REVISION },
			resources: this.#resources.map(({ name }) => ({
				name,
				state: robotApi.ResourceStatus_State.READY,
				revision: DEMO_CONFIG_REVISION,
			})),
		})
	}
}
