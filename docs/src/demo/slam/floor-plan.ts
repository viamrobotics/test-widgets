/**
 * The floor the demo base drives on: a hallway along the x axis with rooms on both sides of it,
 * each entered through one doorway. Everything is in meters, in the plane the SLAM map draws.
 */

/** A point on the floor, in meters. */
export interface FloorPoint {
	readonly x: number
	readonly y: number
}

/** One straight piece of wall. */
export interface Wall {
	readonly from: FloorPoint
	readonly to: FloorPoint
}

/** A rectangular room on one side of the hallway. */
export interface Room {
	readonly minX: number
	readonly maxX: number
	/** Which side of the hallway the room is on: 1 for the +y side, -1 for the -y side. */
	readonly side: 1 | -1
	/** The x of the middle of the room's doorway. */
	readonly doorX: number
}

/** The outer walls of the floor. */
export const FLOOR_BOUNDS = { minX: -6, maxX: 6, minY: -4, maxY: 4 } as const

/** How far the hallway's walls are from the x axis. */
export const HALL_HALF_WIDTH = 0.8

/** The width of every doorway. */
const DOOR_WIDTH = 1.2

/** Every room. Rooms on one side of the hallway share a wall with their neighbors. */
export const ROOMS: readonly Room[] = [
	{ minX: -6, maxX: -2, side: 1, doorX: -4 },
	{ minX: -2, maxX: 2, side: 1, doorX: 0 },
	{ minX: 2, maxX: 6, side: 1, doorX: 4 },
	{ minX: -6, maxX: 0, side: -1, doorX: -3 },
	{ minX: 0, maxX: 6, side: -1, doorX: 3 },
]

function wall(fromX: number, fromY: number, toX: number, toY: number): Wall {
	return { from: { x: fromX, y: fromY }, to: { x: toX, y: toY } }
}

function outerWalls(): Wall[] {
	const { minX, maxX, minY, maxY } = FLOOR_BOUNDS
	return [
		wall(minX, minY, maxX, minY),
		wall(maxX, minY, maxX, maxY),
		wall(maxX, maxY, minX, maxY),
		wall(minX, maxY, minX, minY),
	]
}

/** The room's wall on the hallway, split around its doorway, and the wall it shares to its right. */
function roomWalls({ minX, maxX, side, doorX }: Room): Wall[] {
	const hallY = side * HALL_HALF_WIDTH
	const outerY = side > 0 ? FLOOR_BOUNDS.maxY : FLOOR_BOUNDS.minY
	const walls = [
		wall(minX, hallY, doorX - DOOR_WIDTH / 2, hallY),
		wall(doorX + DOOR_WIDTH / 2, hallY, maxX, hallY),
	]
	if (maxX < FLOOR_BOUNDS.maxX) {
		walls.push(wall(maxX, hallY, maxX, outerY))
	}
	return walls
}

/** Every wall on the floor. */
export const WALLS: readonly Wall[] = [...outerWalls(), ...ROOMS.flatMap(roomWalls)]

/** Whether the point is on the floor, its outer walls included. */
export function isOnFloor({ x, y }: FloorPoint): boolean {
	const { minX, maxX, minY, maxY } = FLOOR_BOUNDS
	return x >= minX && x <= maxX && y >= minY && y <= maxY
}
