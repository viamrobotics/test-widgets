import type { DiscoveryService } from '@viamrobotics/sdk/dist/gen/service/discovery/v1/discovery_connect'

import { type JsonObject, Struct } from '@bufbuild/protobuf'

import { defineDemoResource } from '../demo-resource'

/** One config the demo service finds. */
interface FoundConfig {
	readonly name: string
	readonly api: string
	readonly model: string
	readonly attributes: JsonObject
}

const WEBCAM = {
	api: 'rdk:component:camera',
	model: 'rdk:builtin:webcam',
}

const WEBCAM_SOURCE = {
	video_path: 'video0',
	serial_number: 'DEMO-CAM-0042',
}

// The webcam's names differ only in a trailing index, so the widgets list them as two variants of
// one camera.
const FOUND_CONFIGS: readonly FoundConfig[] = [
	{
		...WEBCAM,
		name: 'webcam-0',
		attributes: { ...WEBCAM_SOURCE, width_px: 640, height_px: 480 },
	},
	{
		...WEBCAM,
		name: 'webcam-1',
		attributes: { ...WEBCAM_SOURCE, width_px: 1280, height_px: 720 },
	},
	{
		name: 'arm',
		api: 'rdk:component:arm',
		model: 'acme:arm:six-axis',
		attributes: { host: '192.168.1.42', serial_number: 'DEMO-ARM-0007' },
	},
	{
		name: 'air-sensor',
		api: 'rdk:component:sensor',
		model: 'acme:sensor:serial-air-quality',
		attributes: { serial_path: '/dev/ttyUSB0', baud_rate: 9600 },
	},
]

/** The demo discovery service, which always finds the same hardware on one machine. */
export const demoResource = defineDemoResource<typeof DiscoveryService>({
	type: 'service',
	subtype: 'discovery',
	service: 'viam.service.discovery.v1.DiscoveryService',
	create: () => ({
		handlers: {
			discoverResources: () => ({
				discoveries: FOUND_CONFIGS.map(({ attributes, ...config }) => ({
					...config,
					attributes: Struct.fromJson(attributes),
				})),
			}),
		},
	}),
})
