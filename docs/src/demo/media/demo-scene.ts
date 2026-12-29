import type { ColoredPoint } from './point-cloud'

interface SceneVector {
	readonly x: number
	readonly y: number
	readonly z: number
}

/** One box-shaped thing standing on the demo table, in meters. */
export interface SceneObject {
	readonly label: string
	readonly center: SceneVector
	readonly size: SceneVector
	/** Its color as `0xRRGGBB`. */
	readonly color: number
}

/** The height of the table's surface. The frame is the camera's: x right, y down, z forward. */
const TABLE_Y = 0.3
const TABLE_CENTER_Z = 1.2
const TABLE_WIDTH = 1.6
const TABLE_DEPTH = 0.9
const TABLE_COLOR = 0x8a_8f_98
const TABLE_POINT_SPACING = 0.02
const OBJECT_POINT_SPACING = 0.01

/** Places an object so its bottom rests on the table. */
function onTable(object: {
	label: string
	x: number
	z: number
	size: SceneVector
	color: number
}): SceneObject {
	const { label, x, z, size, color } = object
	return { label, center: { x, y: TABLE_Y - size.y / 2, z }, size, color }
}

/**
 * The things on the demo table, from left to right. The demo camera's point cloud holds them all,
 * and the demo vision service reports each one, so the two agree.
 */
export const SCENE_OBJECTS: readonly SceneObject[] = [
	onTable({
		label: 'crate',
		x: -0.45,
		z: 1.25,
		size: { x: 0.35, y: 0.25, z: 0.3 },
		color: 0xb4_5f_06,
	}),
	onTable({
		label: 'carton',
		x: 0.05,
		z: 1.1,
		size: { x: 0.14, y: 0.3, z: 0.14 },
		color: 0x1d_6f_b8,
	}),
	onTable({
		label: 'book',
		x: 0.48,
		z: 1.2,
		size: { x: 0.24, y: 0.06, z: 0.3 },
		color: 0x2e_7d_32,
	}),
]

/** Evenly spaced offsets that span `length`, both ends included, centered on zero. */
function spread(length: number, spacing: number): number[] {
	const steps = Math.max(1, Math.round(length / spacing))
	return Array.from({ length: steps + 1 }, (_, step) => (step / steps - 0.5) * length)
}

/** The points on the three faces of an object that a camera above and in front of it can see. */
export function objectPoints({ center, size, color }: SceneObject): ColoredPoint[] {
	const xs = spread(size.x, OBJECT_POINT_SPACING)
	const ys = spread(size.y, OBJECT_POINT_SPACING)
	const zs = spread(size.z, OBJECT_POINT_SPACING)
	// The side facing the camera's own axis.
	const innerX = center.x > 0 ? -size.x / 2 : size.x / 2

	const top = xs.flatMap((x) => zs.map((z) => ({ x, y: -size.y / 2, z })))
	const front = xs.flatMap((x) => ys.map((y) => ({ x, y, z: -size.z / 2 })))
	const side = ys.flatMap((y) => zs.map((z) => ({ x: innerX, y, z })))

	return [...top, ...front, ...side].map((offset) => ({
		x: center.x + offset.x,
		y: center.y + offset.y,
		z: center.z + offset.z,
		color,
	}))
}

/** Every point the demo camera sees: the table and each object on it. */
export function scenePoints(): ColoredPoint[] {
	const table = spread(TABLE_WIDTH, TABLE_POINT_SPACING).flatMap((x) =>
		spread(TABLE_DEPTH, TABLE_POINT_SPACING).map((z) => ({
			x,
			y: TABLE_Y,
			z: TABLE_CENTER_Z + z,
			color: TABLE_COLOR,
		}))
	)
	return [...table, ...SCENE_OBJECTS.flatMap(objectPoints)]
}
