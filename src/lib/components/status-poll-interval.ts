/**
 * How often a small status read polls, such as `isMoving`. The reply is a few fields of a fixed
 * shape, so its widget draws no poll control. A measured or open-ended read takes a
 * `RefetchController` instead.
 */
export const STATUS_POLL_INTERVAL_MS = 500
