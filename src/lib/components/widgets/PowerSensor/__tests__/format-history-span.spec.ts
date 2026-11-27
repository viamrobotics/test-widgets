import {
	type RefetchInterval,
	RefetchIntervals,
} from '#lib/components/refetch-interval-store.svelte.js'
import { describe, expect, it } from 'vitest'

import { formatHistorySpan } from '../format-history-span'

describe('formatHistorySpan', () => {
	it.each<{ interval: RefetchInterval; text: string }>([
		{ interval: RefetchIntervals.LIVE, text: 'Last 2 s' },
		{ interval: RefetchIntervals.HALF_SEC, text: 'Last 36 s' },
		{ interval: RefetchIntervals.ONE_SEC, text: 'Last 72 s' },
		{ interval: RefetchIntervals.FIVE_SEC, text: 'Last 6 min' },
		{ interval: RefetchIntervals.MANUAL, text: 'Last 72 samples' },
	])('reads "$text" at an interval of $interval', ({ interval, text }) => {
		expect(formatHistorySpan(interval)).toBe(text)
	})
})
