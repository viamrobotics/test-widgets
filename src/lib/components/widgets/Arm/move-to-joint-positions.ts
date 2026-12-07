export type ControlMode = 'Jogging' | 'Joint Positions'

export const CONTROL_MODES: ControlMode[] = ['Jogging', 'Joint Positions']
export const CONTROL_MODE_ITEMS = CONTROL_MODES.map((mode) => ({ value: mode, label: mode }))

// Tight enough to catch a real move, loose enough to ignore encoder noise.
export const JOINT_DRIFT_DEGREES = 0.5
