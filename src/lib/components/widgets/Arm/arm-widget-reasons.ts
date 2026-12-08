/** Why a mutation waits while the arm is mid-move. */
export const MOVING_REASON = 'Wait for the arm to stop moving.'

/** Why a manual mode change waits while another is in flight. */
export const MANUAL_MODE_BUSY_REASON = 'Wait for the manual mode change in flight to finish.'

/** Said where a move is held back because the arm is in manual mode. */
export const MANUAL_MODE_TEXT = 'Exit manual mode to move'

/** Said where an arm cannot do manual mode. */
export const MANUAL_MODE_UNSUPPORTED_HINT = 'This arm does not support manual mode.'
