import type { ArmMoveEstimate } from '@viamrobotics/visualization/lib'

const OUT_OF_REACH_CAUTION = 'Estimate: could be out of reach'
const WIDE_SWING_CAUTION = 'Estimate: arm could swing widely'

/** A joint turning more than this can sweep the arm through space the straight line never enters. */
const WIDE_SWING_DEGREES = 90

/**
 * What to warn about before a move, or `undefined` when the estimate finds nothing to warn about. It
 * says "could" because whatever runs the move picks its own joint angles.
 */
export function armMoveCaution(estimate: ArmMoveEstimate): string | undefined {
	if (!estimate.isReachable) return OUT_OF_REACH_CAUTION

	const isWideSwing = estimate.jointChanges.some(
		({ motion, change }) => motion === 'rotational' && Math.abs(change) > WIDE_SWING_DEGREES
	)
	return isWideSwing ? WIDE_SWING_CAUTION : undefined
}
