import { Code, ConnectError, type ServiceImpl } from '@connectrpc/connect'
import type { MotionService } from '@viamrobotics/sdk/dist/gen/service/motion/v1/motion_connect'

import { FLOOR_BOUNDS, isOnFloor } from './floor-plan'
import { type MapBasePlan, MILLIMETERS_PER_METER, demoMapBase } from './map-base'

/** A plan step is keyed by the full resource name of the component it moves. */
const BASE_RESOURCE_NAME_PREFIX = 'rdk:component:base/'

function describeFloor(): string {
	const { minX, maxX, minY, maxY } = FLOOR_BOUNDS
	const [left, right, bottom, top] = [minX, maxX, minY, maxY].map(
		(meters) => meters * MILLIMETERS_PER_METER
	)
	return `x from ${left} to ${right} mm and y from ${bottom} to ${top} mm`
}

function toPlanWithStatus({ componentName, executionId, steps, state }: MapBasePlan) {
	const key = `${BASE_RESOURCE_NAME_PREFIX}${componentName}`
	return {
		plan: {
			id: executionId,
			executionId,
			componentName,
			steps: steps.map((pose) => ({
				step: { [key]: { pose: { x: pose.x, y: pose.y, oZ: 1, theta: pose.theta } } },
			})),
		},
		status: { state },
	}
}

/**
 * The motion service's calls that drive the demo base of the same machine across the SLAM map.
 *
 * @param machineKey The machine the base belongs to.
 */
export function createMapMotionHandlers(
	machineKey: object
): Pick<ServiceImpl<typeof MotionService>, 'moveOnMap' | 'stopPlan' | 'getPlan'> {
	const base = demoMapBase(machineKey)

	/** The latest plan, when it is the named base's. */
	function planFor(componentName: string): MapBasePlan | undefined {
		const plan = base.plan()
		return plan?.componentName === componentName ? plan : undefined
	}

	return {
		moveOnMap: ({ componentName, destination }) => {
			if (destination === undefined) {
				throw new ConnectError('destination is required', Code.InvalidArgument)
			}
			const { x, y, theta } = destination
			if (!isOnFloor({ x: x / MILLIMETERS_PER_METER, y: y / MILLIMETERS_PER_METER })) {
				throw new ConnectError(
					`destination is off the map, which covers ${describeFloor()}`,
					Code.InvalidArgument
				)
			}
			return { executionId: base.drive(componentName, { x, y, theta }) }
		},
		stopPlan: ({ componentName }) => {
			if (planFor(componentName) !== undefined) {
				base.halt()
			}
			return {}
		},
		getPlan: ({ componentName, executionId }) => {
			const plan = planFor(componentName)
			const isRequested =
				plan !== undefined && (executionId === undefined || executionId === plan.executionId)
			return { currentPlanWithStatus: isRequested ? toPlanWithStatus(plan) : undefined }
		},
	}
}
