import type { ConnectRouter, ServiceImpl } from '@connectrpc/connect'
import type { RobotClient } from '@viamrobotics/sdk'

import type { DemoPose } from './demo-pose'

/** A gRPC service descriptor, as the SDK's resource clients hand it to `createServiceClient`. */
export type DemoServiceType = Parameters<RobotClient['createServiceClient']>[0]

/** A frame size a video source offers, in pixels. */
export interface DemoVideoResolution {
	readonly width: number
	readonly height: number
}

/** The live video a demo resource offers. The machine's stream service opens it by resource name. */
export interface DemoVideoSource {
	/** The sizes the stream options list, with the default first. */
	readonly resolutions: readonly DemoVideoResolution[]
	/**
	 * Starts the video and returns it as a new stream with one video track. Opening an open source
	 * closes the last stream first. It runs only in the browser.
	 */
	readonly open: () => MediaStream
	/** Stops the open stream's tracks and whatever draws them. It does nothing when none is open. */
	readonly close: () => void
	/** Resizes the video, open or not. `undefined` returns it to the default size. */
	readonly setResolution: (resolution: DemoVideoResolution | undefined) => void
}

/** A demo resource's place in the machine's frame system, under the resource's own name. */
export interface DemoFrame {
	/** Where the resource is mounted in the world frame, as the frame system config reports it. */
	readonly originPose: DemoPose
	/** Where the resource is now in the world frame. For an arm that is its end effector. */
	readonly currentPose: () => DemoPose
}

/** One live demo resource, built for one mounted demo machine. */
export interface DemoResourceInstance {
	/** Registers the resource's handlers on a router, when `service` is the one it answers. */
	readonly serve: (router: ConnectRouter, service: DemoServiceType) => void
	/** The live video the resource offers, when it has one. */
	readonly videoSource?: DemoVideoSource
	/** The resource's frame, when it has one. A resource without one is left out of the frame system. */
	readonly frame?: DemoFrame
	/** Stops every timer the resource started. The machine calls it on unmount. */
	readonly dispose?: () => void
}

/**
 * The contract every `docs/src/demo/resources/<api>.ts` module exports as `demoResource`, built
 * with `defineDemoResource`. The file name is the API, and the machine names the resource
 * `<api>-1` unless it sets a `name`.
 */
export interface DemoResource {
	/** Whether the resource is a component or a service, as its resource name reports it. */
	readonly type: 'component' | 'service'
	/** The subtype its resource name reports, such as `motor`. */
	readonly subtype: string
	/** The full name of the gRPC service it answers, such as `viam.component.motor.v1.MotorService`. */
	readonly service: string
	/** The name the resource answers to, for a widget that needs a fixed one. */
	readonly name?: string
	/**
	 * Builds fresh state for one machine. It runs on mount, never at module scope or during SSR.
	 * `machineKey` identifies the machine to state from `defineSharedState`.
	 */
	readonly create: (machineKey: object) => DemoResourceInstance
}

/** What `defineDemoResource` takes: a `DemoResource` whose handlers are typed by its service. */
interface DemoResourceSpec<TService extends DemoServiceType> {
	readonly type: DemoResource['type']
	readonly subtype: string
	readonly service: TService['typeName']
	readonly name?: string
	/**
	 * Builds fresh state for one machine and the handlers that read it. A method left out of
	 * `handlers` answers `unimplemented`.
	 */
	readonly create: (machineKey: object) => {
		readonly handlers: Partial<ServiceImpl<TService>>
		readonly videoSource?: DemoVideoSource
		readonly frame?: DemoFrame
		readonly dispose?: () => void
	}
}

/** Whether `service` is the one named `typeName`, narrowed to its descriptor's type. */
export function isService<TService extends DemoServiceType>(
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
		name: spec.name,
		create: (machineKey) => {
			const { handlers, videoSource, frame, dispose } = spec.create(machineKey)
			return {
				videoSource,
				frame,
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
