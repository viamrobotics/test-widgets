import { slamApi } from '@viamrobotics/sdk'
import type { SLAMService } from '@viamrobotics/sdk/dist/gen/service/slam/v1/slam_connect'

import { defineDemoResource } from '../demo-resource'
import { readFloorPlanMap } from '../slam/floor-plan-map'
import { demoMapBase } from '../slam/map-base'

/** How much of a file one message of a stream carries, in bytes. */
const CHUNK_BYTES = 8192

function* chunks(bytes: Uint8Array<ArrayBuffer>) {
	for (let start = 0; start < bytes.length; start += CHUNK_BYTES) {
		yield bytes.subarray(start, start + CHUNK_BYTES)
	}
}

/**
 * The demo SLAM service: a local session that only localizes on a fixed floor plan, and reports the
 * pose of the base the motion service drives. Its internal state is the map itself.
 */
export const demoResource = defineDemoResource<typeof SLAMService>({
	type: 'service',
	subtype: 'slam',
	service: 'viam.service.slam.v1.SLAMService',
	create: (machineKey) => {
		const base = demoMapBase(machineKey)

		return {
			handlers: {
				getPosition: () => {
					const { x, y, theta } = base.pose()
					return { pose: { x, y, z: 0, oX: 0, oY: 0, oZ: 1, theta } }
				},
				getPointCloudMap: async function* () {
					for (const pointCloudPcdChunk of chunks(readFloorPlanMap())) {
						yield { pointCloudPcdChunk }
					}
				},
				getInternalState: async function* () {
					for (const internalStateChunk of chunks(readFloorPlanMap())) {
						yield { internalStateChunk }
					}
				},
				getProperties: () => ({
					cloudSlam: false,
					mappingMode: slamApi.MappingMode.LOCALIZE_ONLY,
					internalStateFileType: '.pcd',
					sensorInfo: [{ name: 'lidar-1', type: slamApi.SensorType.CAMERA }],
				}),
			},
			dispose: base.halt,
		}
	},
})
