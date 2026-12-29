import {
	type Client,
	Code,
	ConnectError,
	createClient,
	createRouterTransport,
	type ServiceImpl,
} from '@connectrpc/connect'
import { type ResourceName, RobotClient, robotApi } from '@viamrobotics/sdk'
import type { StreamService } from '@viamrobotics/sdk/dist/gen/stream/v1/stream_connect'

import {
	type DemoResourceInstance,
	type DemoServiceType,
	type DemoVideoSource,
	isService,
} from './demo-resource'
import { createTrackEvent } from './demo-track-event'

const DEMO_CONFIG_REVISION = 'demo'

const STREAM_SERVICE = 'proto.stream.v1.StreamService'

/** One resource a demo robot client serves. */
interface DemoServedResource {
	/** The resource's name, as `resourceNames` reports it. */
	readonly name: ResourceName
	/** The full name of the gRPC service it answers. */
	readonly service: string
	/** Registers the resource's handlers on the router for that service. */
	readonly serve: DemoResourceInstance['serve']
	/** The live video the resource offers, when it has one. */
	readonly videoSource?: DemoResourceInstance['videoSource']
}

/**
 * A `RobotClient` that never dials. Resource clients built on it talk to an in-memory connect
 * router, so the SDK's own clients serialize every request and response as they would over the
 * wire. It reports a running machine with every served resource ready. It answers the stream service
 * itself, and hands over each opened video as the `track` event a peer connection would raise.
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
		const transport = createRouterTransport((router) => {
			if (isService<typeof StreamService>(service, STREAM_SERVICE)) {
				router.service(service, this.#streamHandlers())
				return
			}
			served?.serve(router, service)
		})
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

	#requireVideoSource(name: string): DemoVideoSource {
		const source = this.#resources.find((resource) => resource.name.name === name)?.videoSource
		if (source === undefined) {
			throw new ConnectError(`no stream named ${name}`, Code.NotFound)
		}
		return source
	}

	#streamHandlers(): Partial<ServiceImpl<typeof StreamService>> {
		return {
			listStreams: () => ({
				names: this.#resources
					.filter(({ videoSource }) => videoSource !== undefined)
					.map(({ name }) => name.name),
			}),
			addStream: ({ name }) => {
				const stream = this.#requireVideoSource(name).open()
				// The SDK matches a stream to its resource by id, and `captureStream` generates a read-only one.
				Object.defineProperty(stream, 'id', { value: name })
				this.emit('track', createTrackEvent(stream))
				return {}
			},
			removeStream: ({ name }) => {
				this.#requireVideoSource(name).close()
				return {}
			},
			getStreamOptions: ({ name }) => ({
				resolutions: this.#requireVideoSource(name).resolutions.map(({ width, height }) => ({
					width,
					height,
				})),
			}),
			setStreamOptions: ({ name, resolution }) => {
				this.#requireVideoSource(name).setResolution(resolution)
				return {}
			},
		}
	}
}
