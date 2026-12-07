export type Direction = 'forward' | 'backward'

export const DIRECTION_SIGN = { forward: 1, backward: -1 } as const satisfies Record<
	Direction,
	number
>
