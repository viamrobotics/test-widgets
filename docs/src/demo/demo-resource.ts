import type { ConnectRouter, ServiceImpl } from '@connectrpc/connect'
import type { RobotClient } from '@viamrobotics/sdk'

/** A gRPC service descriptor, as the SDK's resource clients hand it to `createServiceClient`. */
export type DemoServiceType = Parameters<RobotClient['createServiceClient']>[0]

/** One live demo resource, built for one mounted demo machine. */
export interface DemoResourceInstance {
	/** Registers the resource's handlers on a router, when `service` is the one it answers. */
	readonly serve: (router: ConnectRouter, service: DemoServiceType) => void
	/** Stops every timer the resource started. The machine calls it on unmount. */
	readonly dispose?: () => void
}

/**
 * The contract every `docs/src/demo/resources/<api>.ts` module exports as `demoResource`, built
 * with `defineDemoResource`. The file name is the API, and the machine names the resource
 * `<api>-1`.
 */
export interface DemoResource {
	/** Whether the resource is a component or a service, as its resource name reports it. */
	readonly type: 'component' | 'service'
	/** The subtype its resource name reports, such as `motor`. */
	readonly subtype: string
	/** The full name of the gRPC service it answers, such as `viam.component.motor.v1.MotorService`. */
	readonly service: string
	/** Builds fresh state for one machine. It runs on mount, never at module scope or during SSR. */
	readonly create: () => DemoResourceInstance
}

/** What `defineDemoResource` takes: a `DemoResource` whose handlers are typed by its service. */
interface DemoResourceSpec<TService extends DemoServiceType> {
	readonly type: DemoResource['type']
	readonly subtype: string
	readonly service: TService['typeName']
	/**
	 * Builds fresh state for one machine and the handlers that read it. A method left out of
	 * `handlers` answers `unimplemented`.
	 */
	readonly create: () => {
		readonly handlers: Partial<ServiceImpl<TService>>
		readonly dispose?: () => void
	}
}

function isService<TService extends DemoServiceType>(
	service: DemoServiceType,
	typeName: TService['typeName']
): service is TService {
	return service.typeName === typeName
}

/**
 * Defines a demo resource whose handlers are checked against its service's proto messages. Pass
 * the service descriptor's type, imported with `import type` from the SDK's generated
 * `*_connect` module.
 */
export function defineDemoResource<TService extends DemoServiceType>(
	spec: DemoResourceSpec<TService>
): DemoResource {
	return {
		type: spec.type,
		subtype: spec.subtype,
		service: spec.service,
		create: () => {
			const { handlers, dispose } = spec.create()
			return {
				dispose,
				serve: (router, service) => {
					if (isService<TService>(service, spec.service)) {
						router.service(service, handlers)
					}
				},
			}
		},
	}
}
