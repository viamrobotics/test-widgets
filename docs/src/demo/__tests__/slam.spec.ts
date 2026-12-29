import { Code } from '@connectrpc/connect'
import { motionApi, MotionClient, SlamClient } from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'
import { FLOOR_BOUNDS, type FloorPoint, type Wall, WALLS } from '../slam/floor-plan'

const BASE_NAME = 'base-1'
const STEP_KEY = `rdk:component:base/${BASE_NAME}`
const MM_PER_METER = 1000
const HALF_SECOND_MS = 500
const FAR_FUTURE_MS = 60_000
const HEADING = 30
const PCD_BYTES_PER_POINT = 16
const PCD_BYTES_PER_FIELD = 4
/** One destination in each room and one in the hallway, in millimeters. */
const DESTINATIONS_MM = [
	{ x: -5500, y: 3500 },
	{ x: 1500, y: 3500 },
	{ x: 5500, y: 1000 },
	{ x: -500, y: -3500 },
	{ x: 5500, y: -3500 },
	{ x: -5500, y: 0 },
]
const FAR_ROOM_MM = { x: 5000, y: 3000 }

function pose({ x, y }: FloorPoint) {
	return { x, y, z: 0, oX: 0, oY: 0, oZ: 1, theta: HEADING }
}

function cross(origin: FloorPoint, a: FloorPoint, b: FloorPoint): number {
	return (a.x - origin.x) * (b.y - origin.y) - (a.y - origin.y) * (b.x - origin.x)
}

function rangesOverlap(a: number, b: number, c: number, d: number): boolean {
	return Math.max(Math.min(a, b), Math.min(c, d)) <= Math.min(Math.max(a, b), Math.max(c, d))
}

/** Whether the segment touches the wall. The range checks keep apart two pieces of one line. */
function crossesWall(from: FloorPoint, to: FloorPoint, wall: Wall): boolean {
	return (
		rangesOverlap(from.x, to.x, wall.from.x, wall.to.x) &&
		rangesOverlap(from.y, to.y, wall.from.y, wall.to.y) &&
		cross(from, to, wall.from) * cross(from, to, wall.to) <= 0 &&
		cross(wall.from, wall.to, from) * cross(wall.from, wall.to, to) <= 0
	)
}

/** The smallest and largest x and y of a binary PCD's points. */
function pcdBounds(pcd: Uint8Array) {
	const marker = 'DATA binary\n'
	const text = new TextDecoder().decode(pcd)
	const dataStart = text.indexOf(marker) + marker.length
	const count = Number(/POINTS (\d+)/u.exec(text)?.[1])
	const view = new DataView(pcd.buffer, pcd.byteOffset + dataStart)
	const xs: number[] = []
	const ys: number[] = []
	for (let index = 0; index < count; index += 1) {
		xs.push(view.getFloat32(index * PCD_BYTES_PER_POINT, true))
		ys.push(view.getFloat32(index * PCD_BYTES_PER_POINT + PCD_BYTES_PER_FIELD, true))
	}
	return {
		byteLength: dataStart + count * PCD_BYTES_PER_POINT,
		minX: Math.min(...xs),
		maxX: Math.max(...xs),
		minY: Math.min(...ys),
		maxY: Math.max(...ys),
	}
}

describe('demo SLAM', () => {
	let machine: DemoMachine | undefined

	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		machine?.dispose()
		machine = undefined
		vi.useRealTimers()
	})

	function demoSlam() {
		machine = createDemoMachine()
		return {
			slam: new SlamClient(machine.client, demoResourceName('slam')),
			motion: new MotionClient(machine.client, 'builtin'),
		}
	}

	function moveTo(motion: MotionClient, destination: FloorPoint) {
		return motion.moveOnMap(pose(destination), BASE_NAME, demoResourceName('slam'))
	}

	async function planState(motion: MotionClient) {
		const { currentPlanWithStatus } = await motion.getPlan(BASE_NAME, true)
		return currentPlanWithStatus?.status?.state
	}

	async function position(slam: SlamClient) {
		const { pose: current } = await slam.getPosition()
		return { x: current?.x, y: current?.y, theta: current?.theta }
	}

	it('arrives at the destination, reported in millimeters', async () => {
		const { slam, motion } = demoSlam()

		const executionId = await moveTo(motion, FAR_ROOM_MM)
		await vi.advanceTimersByTimeAsync(FAR_FUTURE_MS)

		expect(executionId).not.toBe('')
		await expect(position(slam)).resolves.toEqual({ ...FAR_ROOM_MM, theta: HEADING })
		await expect(planState(motion)).resolves.toBe(motionApi.PlanState.SUCCEEDED)
		expect(vi.getTimerCount()).toBe(0)
	})

	it('has a plan in progress mid-drive for the named base only', async () => {
		const { motion } = demoSlam()
		await expect(planState(motion)).resolves.toBeUndefined()

		await moveTo(motion, FAR_ROOM_MM)
		await vi.advanceTimersByTimeAsync(HALF_SECOND_MS)

		await expect(planState(motion)).resolves.toBe(motionApi.PlanState.IN_PROGRESS)
		const other = await motion.getPlan('other-base', true)
		expect(other.currentPlanWithStatus).toBeUndefined()
	})

	it('stops partway on Stop and stays there', async () => {
		const { slam, motion } = demoSlam()
		const start = await position(slam)
		await moveTo(motion, FAR_ROOM_MM)
		await vi.advanceTimersByTimeAsync(HALF_SECOND_MS)

		await motion.stopPlan(BASE_NAME)
		const stoppedAt = await position(slam)
		await vi.advanceTimersByTimeAsync(FAR_FUTURE_MS)

		expect(stoppedAt).not.toEqual(start)
		expect(stoppedAt.x).toBeLessThan(FAR_ROOM_MM.x)
		await expect(position(slam)).resolves.toEqual(stoppedAt)
		await expect(planState(motion)).resolves.toBe(motionApi.PlanState.STOPPED)
		expect(vi.getTimerCount()).toBe(0)
	})

	it('plans through doorways between any two places, never through a wall', async () => {
		const { motion } = demoSlam()

		for (const from of DESTINATIONS_MM) {
			for (const to of DESTINATIONS_MM) {
				await moveTo(motion, from)
				await vi.advanceTimersByTimeAsync(FAR_FUTURE_MS)
				await moveTo(motion, to)
				const { currentPlanWithStatus } = await motion.getPlan(BASE_NAME, true)
				const points = (currentPlanWithStatus?.plan?.steps ?? []).map((step) => ({
					x: (step.step[STEP_KEY]?.pose?.x ?? Number.NaN) / MM_PER_METER,
					y: (step.step[STEP_KEY]?.pose?.y ?? Number.NaN) / MM_PER_METER,
				}))

				expect(points.length).toBeGreaterThan(1)
				const crossings = points
					.slice(1)
					.flatMap((point, index) =>
						WALLS.filter((wall) => crossesWall(points[index] ?? point, point, wall))
					)
				expect(crossings).toEqual([])
				await vi.advanceTimersByTimeAsync(FAR_FUTURE_MS)
			}
		}
	})

	it('rejects a destination off the map without moving', async () => {
		const { slam, motion } = demoSlam()
		const start = await position(slam)
		const offMap = { x: (FLOOR_BOUNDS.maxX + 1) * MM_PER_METER, y: 0 }

		await expect(moveTo(motion, offMap)).rejects.toMatchObject({ code: Code.InvalidArgument })

		expect(vi.getTimerCount()).toBe(0)
		await expect(position(slam)).resolves.toEqual(start)
	})

	it('holds no timer while idle or after dispose', async () => {
		const { slam, motion } = demoSlam()
		await slam.getProperties()
		await slam.getPosition()
		await motion.stopPlan(BASE_NAME)
		expect(vi.getTimerCount()).toBe(0)

		await moveTo(motion, FAR_ROOM_MM)
		expect(vi.getTimerCount()).toBe(1)
		machine?.dispose()

		expect(vi.getTimerCount()).toBe(0)
	})

	it('streams a whole map that holds the start of the base', async () => {
		const { slam } = demoSlam()

		const map = await slam.getPointCloudMap()
		const start = await position(slam)
		const bounds = pcdBounds(map)

		expect(map.byteLength).toBe(bounds.byteLength)
		expect(bounds).toMatchObject(FLOOR_BOUNDS)
		expect((start.x ?? Number.NaN) / MM_PER_METER).toBeGreaterThan(bounds.minX)
		expect((start.x ?? Number.NaN) / MM_PER_METER).toBeLessThan(bounds.maxX)
		await expect(slam.getInternalState()).resolves.toEqual(map)
	})
})
