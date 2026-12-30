import { type ColoredPoint, encodePointCloud } from '../media/point-cloud'
import { type Wall, WALLS } from './floor-plan'

/** The distance between neighboring points of a wall, close enough that a wall reads as a line. */
const POINT_SPACING = 0.04

/** The map reads a point's probability of being occupied from its blue channel, from 0 to 100. */
const OCCUPIED_COLOR = 100

function wallPoints({ from, to }: Wall): ColoredPoint[] {
	const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / POINT_SPACING)
	return Array.from({ length: steps + 1 }, (_, step) => ({
		x: from.x + ((to.x - from.x) * step) / steps,
		y: from.y + ((to.y - from.y) * step) / steps,
		z: 0,
		color: OCCUPIED_COLOR,
	}))
}

let encodedMap: Uint8Array<ArrayBuffer> | undefined

/** The floor's walls as a PCD file. It is built on the first call and kept for later ones. */
export function readFloorPlanMap(): Uint8Array<ArrayBuffer> {
	encodedMap ??= encodePointCloud(WALLS.flatMap(wallPoints))
	return encodedMap
}
