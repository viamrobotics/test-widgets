import { appRobotApi, Struct } from '@viamrobotics/sdk'

import type { JsonObject } from '../../flatten-attributes'

const camera = 'rdk:component:camera'

const switchApi = 'rdk:component:switch'

const webcamModel = 'viam:camera:webcam'

export const webcamModes = Array.from({ length: 6 }, (_, index) =>
	makeConfig(`IntegratedCamera-${index}`, camera, webcamModel, {
		video_path: 'video0',
		width_px: index % 2 === 0 ? 640 : 1280,
		height_px: index % 2 === 0 ? 480 : 720,
		frame_rate: index < 3 ? 30 : 60,
	})
)

export const fakeServices = [
	makeConfig('fake1', 'rdk:component:motor', 'viam:motor:fake'),
	makeConfig('fake2', 'rdk:component:sensor', 'viam:motor:fake'),
]

export const onvifStreams = [
	makeConfig('amcrest-url0', camera, 'viam:camera:onvif', { url: 'rtsp://a/main' }),
	makeConfig('amcrest-url1', camera, 'viam:camera:onvif', { url: 'rtsp://a/sub' }),
]

export const upnpEndpoints = [
	makeConfig('upnp-0-video', camera, 'viam:camera:upnp', { path: '/a' }),
	makeConfig('upnp-1-video', camera, 'viam:camera:upnp', { path: '/b' }),
]

export const loneIndexed = makeConfig('solo-0', camera, 'viam:camera:webcam', { video_path: 'v' })

export const hueAxes = [
	makeConfig('color-x', switchApi, 'viam:switch:hue', { id: 1 }),
	makeConfig('color-y', switchApi, 'viam:switch:hue', { id: 1 }),
]

export function makeConfig(name: string, api: string, model: string, attributes: JsonObject = {}) {
	return new appRobotApi.ComponentConfig({
		name,
		api,
		model,
		attributes: Struct.fromJson(structuredClone(attributes)),
	})
}
