import type { MotionService } from '@viamrobotics/sdk/dist/gen/service/motion/v1/motion_connect'

import { createArmMotionHandlers } from '../arm/arm-motion-handlers'
import { defineDemoResource } from '../demo-resource'
import { createMapMotionHandlers } from '../slam/map-motion-handlers'

/**
 * The demo motion service. It moves the same machine's demo arm, and drives a base across its SLAM
 * map. It holds no state and no timer of its own, since the arm and the map keep theirs.
 */
export const demoResource = defineDemoResource<typeof MotionService>({
	type: 'service',
	subtype: 'motion',
	service: 'viam.service.motion.v1.MotionService',
	// The arm widgets send joint goals only to a motion service with this name.
	name: 'builtin',
	create: (machineKey) => ({
		handlers: {
			...createArmMotionHandlers(machineKey),
			...createMapMotionHandlers(machineKey),
		},
	}),
})
