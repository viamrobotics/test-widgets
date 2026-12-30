import { motionApi } from '@viamrobotics/sdk'

import { defineSharedState } from '../shared-state'
import type { FloorPoint } from './floor-plan'
import { planRoute } from './floor-plan-route'

/** Millimeters in one meter. SLAM and motion positions are in millimeters, the floor in meters. */
export const MILLIMETERS_PER_METER = 1000

/** Where the base is when the machine starts, in millimeters, heading along +x. */
const START_POSITION_MM = { x: -1000, y: 0 }

const SPEED_MM_PER_SECOND = 800

/** How often the drive timer advances the base, in milliseconds. */
const TICK_PERIOD_MS = 100

const MILLISECONDS_PER_SECOND = 1000

const STEP_MM = (SPEED_MM_PER_SECOND * TICK_PERIOD_MS) / MILLISECONDS_PER_SECOND

const DEGREES_PER_HALF_TURN = 180

/** A position in millimeters and a heading in degrees, counterclockwise from +x. */
interface MapBasePose {
	readonly x: number
	readonly y: number
	readonly theta: number
}

/** The latest drive of the base. */
export interface MapBasePlan {
	/** The name the drive was asked for. */
	readonly componentName: string
	readonly executionId: string
	/** The poses the drive passes, in millimeters, from where it started to its destination. */
	readonly steps: readonly MapBasePose[]
	readonly state: motionApi.PlanState
}

/** The base on one machine's SLAM map. One timer runs, and only while the base drives. */
interface MapBase {
	readonly pose: () => MapBasePose
	readonly plan: () => MapBasePlan | undefined
	/**
	 * Replaces any drive in progress with one to `destination`, which must be on the floor, and
	 * returns its execution id at once. The base ends at the destination's heading.
	 */
	readonly drive: (componentName: string, destination: MapBasePose) => string
	/** Stops the drive in progress where the base is. It does nothing when none is in progress. */
	readonly halt: () => void
}

function toMeters({ x, y }: MapBasePose): FloorPoint {
	return { x: x / MILLIMETERS_PER_METER, y: y / MILLIMETERS_PER_METER }
}

function headingDegrees(from: MapBasePose, to: { x: number; y: number }): number {
	return (Math.atan2(to.y - from.y, to.x - from.x) * DEGREES_PER_HALF_TURN) / Math.PI
}

function planSteps(start: MapBasePose, destination: MapBasePose): MapBasePose[] {
	const route = planRoute(toMeters(start), toMeters(destination))
	const between = route.slice(1, -1).map(({ x, y }) => ({
		x: x * MILLIMETERS_PER_METER,
		y: y * MILLIMETERS_PER_METER,
		theta: destination.theta,
	}))
	return [start, ...between, destination]
}

function createMapBase(): MapBase {
	let pose: MapBasePose = { ...START_POSITION_MM, theta: 0 }
	let plan: MapBasePlan | undefined
	let remaining: MapBasePose[] = []
	let timer: ReturnType<typeof setInterval> | undefined
	let executionCount = 0

	function endDrive(state: motionApi.PlanState): void {
		if (timer === undefined) {
			return
		}
		clearInterval(timer)
		timer = undefined
		remaining = []
		if (plan !== undefined) {
			plan = { ...plan, state }
		}
	}

	/** Moves one tick's distance along the route, carrying what is left past a corner onto the next leg. */
	function tick(): void {
		let budgetMm = STEP_MM
		let next = remaining[0]
		while (next !== undefined) {
			const distanceMm = Math.hypot(next.x - pose.x, next.y - pose.y)
			if (distanceMm > budgetMm) {
				const fraction = budgetMm / distanceMm
				pose = {
					x: pose.x + (next.x - pose.x) * fraction,
					y: pose.y + (next.y - pose.y) * fraction,
					theta: headingDegrees(pose, next),
				}
				return
			}
			budgetMm -= distanceMm
			pose = next
			remaining.shift()
			next = remaining[0]
		}
		endDrive(motionApi.PlanState.SUCCEEDED)
	}

	return {
		pose: () => pose,
		plan: () => plan,
		drive: (componentName, destination) => {
			endDrive(motionApi.PlanState.STOPPED)
			executionCount += 1
			const executionId = `demo-map-execution-${executionCount}`
			const steps = planSteps(pose, destination)
			plan = { componentName, executionId, steps, state: motionApi.PlanState.IN_PROGRESS }
			remaining = steps.slice(1)
			timer = setInterval(tick, TICK_PERIOD_MS)
			return executionId
		},
		halt: () => {
			endDrive(motionApi.PlanState.STOPPED)
		},
	}
}

/** The one base on a machine's map, which the SLAM service reads and the motion service drives. */
export const demoMapBase = defineSharedState(createMapBase)
