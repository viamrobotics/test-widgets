/**
 * How often `Arm.Jog` and `Arm.Joints` re-read whether the arm is in manual mode. The widgets that
 * show the mode poll at `STATUS_POLL_INTERVAL_MS`.
 */
export const MANUAL_MODE_REFETCH_INTERVAL_MS = 1000
