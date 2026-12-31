const MOVING_REASON = 'Wait for the arm to stop moving.'

/** Why no move is sent while the arm's position is unknown. */
export const POSITION_UNREAD_REASON = "Can't read the arm's position."

interface MoveBlockers {
	isMoving: boolean
	/** The last position read failed, so the position on screen can be out of date. */
	hasReadFailed: boolean
}

/**
 * Why a move that fills its unedited values from the live position is held back, or `undefined` when
 * it can be sent. A failed read keeps its last value, and a move must not carry that to the arm.
 */
export function moveHeldBackReason({ isMoving, hasReadFailed }: MoveBlockers) {
	if (isMoving) return MOVING_REASON
	if (hasReadFailed) return POSITION_UNREAD_REASON
	return undefined
}

/** Why a manual mode change waits while another is in flight. */
export const MANUAL_MODE_BUSY_REASON = 'Wait for the manual mode change in flight to finish.'

/** Said where a move is held back because the arm is in manual mode. */
export const MANUAL_MODE_TEXT = 'Exit manual mode to move'

/** Said where an arm cannot do manual mode. */
export const MANUAL_MODE_UNSUPPORTED_HINT = 'This arm does not support manual mode.'
