import { type FloorPoint, HALL_HALF_WIDTH, type Room, ROOMS } from './floor-plan'

/** How far from a doorway's wall the route lines up with the door, so it clears the door frame. */
const DOOR_APPROACH = 0.4

/** The room that holds the point, or `undefined` for a point in the hallway. */
function findRoom({ x, y }: FloorPoint): Room | undefined {
	if (Math.abs(y) <= HALL_HALF_WIDTH) {
		return undefined
	}
	return ROOMS.find((room) => Math.sign(y) === room.side && x >= room.minX && x <= room.maxX)
}

/** The two points that take a straight line through the room's doorway, hallway side first. */
function doorwayPoints(room: Room | undefined): FloorPoint[] {
	if (room === undefined) {
		return []
	}
	const { doorX, side } = room
	return [
		{ x: doorX, y: side * (HALL_HALF_WIDTH - DOOR_APPROACH) },
		{ x: doorX, y: side * (HALL_HALF_WIDTH + DOOR_APPROACH) },
	]
}

/**
 * The points a base passes to get from `start` to `end` without crossing a wall, both ends
 * included. The rooms and the hallway are rectangles, so a straight line inside one is clear, and
 * only a change of room goes through doorways.
 */
export function planRoute(start: FloorPoint, end: FloorPoint): FloorPoint[] {
	const startRoom = findRoom(start)
	const endRoom = findRoom(end)
	if (startRoom === endRoom) {
		return [start, end]
	}
	return [start, ...doorwayPoints(startRoom).reverse(), ...doorwayPoints(endRoom), end]
}
