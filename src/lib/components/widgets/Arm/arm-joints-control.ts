export type HeldControl = { kind: 'zero' } | { kind: 'home' }

export const BUILTIN_MOTION_SERVICE = 'builtin'
export const DEGREES_UNIT = '°'
export const LOADING_LIMITS_TEXT = 'Waiting for the joint limits to load.'
export const BUSY_REASON = 'Wait for the move in flight to finish.'
export const NO_POSE_REASON = 'Wait for the arm pose to load.'
export const NO_POSITIONS_REASON = 'Wait for the joint positions to load.'
export const NO_HOME_REASON = 'Set a home position first.'
export const ZERO_LABEL = 'Zero'
export const HOME_LABEL = 'Home'
