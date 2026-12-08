/** Encodes `depths` as a big-endian Viam depth frame of `width` by `height`. */
export function encodeDepthFrame(width: number, height: number, depths: number[]) {
	const bytes = new Uint8Array(24 + depths.length * 2)
	const view = new DataView(bytes.buffer)
	view.setBigUint64(0, 0x44_45_50_54_48_4d_41_50n, false)
	view.setBigUint64(8, BigInt(width), false)
	view.setBigUint64(16, BigInt(height), false)
	for (const [index, depth] of depths.entries()) {
		view.setUint16(24 + index * 2, depth, false)
	}

	return bytes
}
