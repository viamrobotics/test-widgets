/** One point of a demo cloud, in meters, with its color as `0xRRGGBB`. */
export interface ColoredPoint {
	readonly x: number
	readonly y: number
	readonly z: number
	readonly color: number
}

/** The MIME type a camera reports for the bytes `encodePointCloud` writes. */
export const POINT_CLOUD_MIME_TYPE = 'pointcloud/pcd'

const BYTES_PER_FIELD = 4
const FIELDS_PER_POINT = 4
const BYTES_PER_POINT = BYTES_PER_FIELD * FIELDS_PER_POINT
const LITTLE_ENDIAN = true

/** Encodes points as a binary PCD file, the format Viam cameras and vision services return. */
export function encodePointCloud(points: readonly ColoredPoint[]): Uint8Array<ArrayBuffer> {
	const header = new TextEncoder().encode(
		[
			'VERSION .7',
			'FIELDS x y z rgb',
			'SIZE 4 4 4 4',
			'TYPE F F F I',
			'COUNT 1 1 1 1',
			`WIDTH ${points.length}`,
			'HEIGHT 1',
			'VIEWPOINT 0 0 0 1 0 0 0',
			`POINTS ${points.length}`,
			'DATA binary',
			'',
		].join('\n')
	)

	const bytes = new Uint8Array(header.length + points.length * BYTES_PER_POINT)
	bytes.set(header)
	const view = new DataView(bytes.buffer, header.length)
	for (const [index, { x, y, z, color }] of points.entries()) {
		const offset = index * BYTES_PER_POINT
		view.setFloat32(offset, x, LITTLE_ENDIAN)
		view.setFloat32(offset + BYTES_PER_FIELD, y, LITTLE_ENDIAN)
		view.setFloat32(offset + BYTES_PER_FIELD * 2, z, LITTLE_ENDIAN)
		view.setInt32(offset + BYTES_PER_FIELD * 3, color, LITTLE_ENDIAN)
	}
	return bytes
}
