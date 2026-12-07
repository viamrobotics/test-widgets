import type { JogDirection } from '#lib/components/jog-move.js'
import type { JogRange } from '#lib/components/useJogQueue.svelte.js'

import type { JogAxis, JogFrame, JogMotion, JogPose } from './jog-pose-goal'
import type { RollPitchYawDegrees } from './orientation-vector'

export type JogKind = JogMotion['kind']

export interface JogRowSpec {
	label: string
	axis: JogAxis
}

/** What a row's entry started from. The move composes its total onto this pose, in this frame. */
export interface JogStart {
	kind: JogKind
	axis: JogAxis
	label: string
	pose: JogPose
	frame: JogFrame
	isStraightLine: boolean
}

export const MILLIMETERS = 'mm'
export const DEGREES = '°'

export const POSITION_ROWS: JogRowSpec[] = [
	{ label: 'X', axis: 'x' },
	{ label: 'Y', axis: 'y' },
	{ label: 'Z', axis: 'z' },
]

export const ORIENTATION_ROWS: JogRowSpec[] = [
	{ label: 'Roll', axis: 'x' },
	{ label: 'Pitch', axis: 'y' },
	{ label: 'Yaw', axis: 'z' },
]

export const ANGLE_ABOUT_AXIS: Record<JogAxis, keyof RollPitchYawDegrees> = {
	x: 'roll',
	y: 'pitch',
	z: 'yaw',
}

export const FRAME_ITEMS = [
	{ value: 'world', label: 'World' },
	{ value: 'end-effector', label: 'End effector' },
] satisfies { value: JogFrame; label: string }[]

export const FRAME_NAMES: Record<JogFrame, string> = {
	world: 'World',
	'end-effector': 'End effector',
}
export const DIRECTION_SIGN: Record<JogDirection, number> = { decrease: -1, increase: 1 }

// The queue sums a row's travel from zero. The move composes that total onto the start pose.
export const UNBOUNDED_TRAVEL: JogRange = {
	start: 0,
	min: Number.NEGATIVE_INFINITY,
	max: Number.POSITIVE_INFINITY,
}

// The end effector's position in its own frame is always zero.
export const END_EFFECTOR_ORIGIN = 0
export const NO_MOTION_TEXT = 'Jogging needs a motion service that can move this arm.'
