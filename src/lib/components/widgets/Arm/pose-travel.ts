import type { Pose } from '@viamrobotics/sdk'

import { radiansToDegrees } from '#lib/format.js'

import { orientationVectorToQuaternion } from './orientation-vector'

const WHOLE_NUMBERS_FROM = 10

/**
 * How far a move from `from` to `to` takes the end of the arm, such as "Moves 911 mm, turns 90°".
 * The distance is a straight line, so the path the arm takes can be longer. The turn is left out
 * when it rounds to 0.
 */
export function describePoseTravel(from: Pose, to: Pose): string {
	const distance = formatTravel(Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z))
	const turn = formatTravel(turnDegrees(from, to))

	return turn === '0' ? `Moves ${distance} mm` : `Moves ${distance} mm, turns ${turn}°`
}

function turnDegrees(from: Pose, to: Pose) {
	return radiansToDegrees(
		orientationVectorToQuaternion(from).angleTo(orientationVectorToQuaternion(to))
	)
}

// One decimal keeps a small move from reading as none. Above that, it is noise.
function formatTravel(value: number) {
	const tenths = Number(value.toFixed(1))
	return tenths < WHOLE_NUMBERS_FROM ? String(tenths) : value.toFixed(0)
}
