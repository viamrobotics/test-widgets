import { Timestamp } from '@viamrobotics/sdk'
import { describe, expect, it } from 'vitest'

import { formatTimestampClock } from '../format-timestamp-clock'

describe('formatTimestampClock', () => {
	it('reads the timestamp as the local clock time it names', () => {
		const date = new Date(2026, 0, 1, 12, 30, 15)

		expect(formatTimestampClock(Timestamp.fromDate(date))).toBe('12:30:15 PM')
	})

	it('reads an unset timestamp as undefined', () => {
		expect(formatTimestampClock(undefined)).toBeUndefined()
	})
})
