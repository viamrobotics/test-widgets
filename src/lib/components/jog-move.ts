/** How long a sent or failed move stays on its row before the readout returns. */
export const JOG_RESULT_DISPLAY_MS = 1200

/** Which way a stepper moves its row's value. */
export type JogDirection = 'decrease' | 'increase'

/** Where a jog's move is. `queuing` collects steps before anything is sent. */
export type JogMoveStatus = 'queuing' | 'sending' | 'sent' | 'failed'

/** The move a jog row shows in place of its readout. `target` is in the row's own units. */
export interface JogMove {
	target: number
	status: JogMoveStatus
}
