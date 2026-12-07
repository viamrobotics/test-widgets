/** The largest absolute 16-bit little-endian sample in `bytes`. */
export function clipPeak(bytes: Uint8Array) {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
	let peak = 0
	for (let offset = 0; offset < bytes.byteLength; offset += 2) {
		peak = Math.max(peak, Math.abs(view.getInt16(offset, true)))
	}

	return peak
}
