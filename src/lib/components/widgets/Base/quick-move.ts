import type { Vector3 } from '@viamrobotics/sdk'

import { mdiArrowUp, mdiUndo } from '@mdi/js'

export type DriveDirection = 'forward' | 'left' | 'backward' | 'right'

export type Notice = 'stop-sent' | 'engage-refused'

interface DriveButton {
	direction: DriveDirection
	label: string
	key: string
	icon: string
	gridClass: string
	iconClass?: string
}

export const DEFAULT_POWER_FRACTION = 0.5
export const MIN_POWER_FRACTION = 0
export const MAX_POWER_FRACTION = 1
export const POWER_STEP = 0.05
export const NOT_CONNECTED_REASON = 'Wait for the machine to connect.'
export const ZERO_VECTOR: Vector3 = { x: 0, y: 0, z: 0 }
export const ARROW_KEY_PREFIX = 'Arrow'

// When setPower commands are sent in quick succession, the RDK base model sometimes handles the
// responses out of order. To make sure the base truly stops, a second zero follows 50 ms later.
export const SECOND_STOP_DELAY_MS = 50

// Source order is the tab order of the cross: Forward on the top row, then Left, Backward, Right.
export const DRIVE_BUTTONS: DriveButton[] = [
	{
		direction: 'forward',
		label: 'Forward',
		key: 'W',
		icon: mdiArrowUp,
		gridClass: 'col-start-2 row-start-1',
	},
	{
		direction: 'left',
		label: 'Left',
		key: 'A',
		icon: mdiUndo,
		gridClass: 'col-start-1 row-start-2',
	},
	{
		direction: 'backward',
		label: 'Backward',
		key: 'S',
		icon: mdiArrowUp,
		iconClass: 'rotate-180',
		gridClass: 'col-start-2 row-start-2',
	},
	{
		direction: 'right',
		label: 'Right',
		key: 'D',
		icon: mdiUndo,
		iconClass: '-scale-x-100',
		gridClass: 'col-start-3 row-start-2',
	},
]

export const DIRECTIONS: DriveDirection[] = ['forward', 'left', 'backward', 'right']

export type Power = [linear: Vector3, angular: Vector3]
