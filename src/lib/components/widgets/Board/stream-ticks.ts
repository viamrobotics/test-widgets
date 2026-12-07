export interface StreamedTick {
	pinName: string
	high: boolean
	time: number
}

export interface KeyedTick extends StreamedTick {
	key: number
}

export const INTERRUPTS_PLACEHOLDER = 'd1, d2'

export const INTERRUPTS_HINT = 'Separate names with commas'

export const STREAMING_REASON = 'A stream is already running.'

export const MAX_TICKS = 20

export const NANOSECONDS_PER_MILLISECOND = 1_000_000

export const TWO_DIGITS = 2

export const THREE_DIGITS = 3
