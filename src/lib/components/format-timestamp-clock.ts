import type { PlainMessage, Timestamp } from '@viamrobotics/sdk'

const MILLISECONDS_PER_SECOND = 1000
const NANOSECONDS_PER_MILLISECOND = 1_000_000

/** A protobuf timestamp as a local clock time, such as `12:30:15 PM`. Unset reads as `undefined`. */
export function formatTimestampClock(
	timestamp: PlainMessage<Timestamp> | undefined
): string | undefined {
	if (timestamp === undefined) return undefined
	const milliseconds =
		Number(timestamp.seconds) * MILLISECONDS_PER_SECOND +
		timestamp.nanos / NANOSECONDS_PER_MILLISECOND
	return new Date(milliseconds).toLocaleTimeString()
}
