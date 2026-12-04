const MAX_LATITUDE = 90

/** A coordinate the map can take. `NaN` and `Infinity` read as no coordinate. */
export const safeReadCoordinate = (coordinate: number | undefined) => {
	if (coordinate === undefined || !Number.isFinite(coordinate)) {
		return undefined
	}

	return coordinate
}

/** A latitude the map can take. The map throws on one outside -90 to 90. */
export const safeReadLatitude = (latitude: number | undefined) => {
	const coordinate = safeReadCoordinate(latitude)
	if (coordinate === undefined || Math.abs(coordinate) > MAX_LATITUDE) {
		return undefined
	}

	return coordinate
}
