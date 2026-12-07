export const MILLISECONDS_PER_SECOND = 1000
export const NANOSECONDS_PER_MILLISECOND = 1_000_000

export function buildEventTime(timeMs: number) {
	const seconds = Math.floor(timeMs / MILLISECONDS_PER_SECOND)
	return {
		seconds: BigInt(seconds),
		nanos: (timeMs - seconds * MILLISECONDS_PER_SECOND) * NANOSECONDS_PER_MILLISECOND,
	}
}
