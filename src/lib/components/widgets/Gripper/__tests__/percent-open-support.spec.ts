import { describe, expect, it } from 'vitest'

import { readPercentOpenSupport } from '../percent-open-support'

describe('readPercentOpenSupport', () => {
	it.each([
		{ data: { percentOpenSupported: true }, isError: false, support: 'supported' },
		{ data: { percentOpenSupported: false }, isError: false, support: 'unsupported' },
		{ data: undefined, isError: true, support: 'unsupported' },
		{ data: undefined, isError: false, support: 'unknown' },
	])('reads $support from data $data with isError $isError', ({ data, isError, support }) => {
		expect(readPercentOpenSupport({ data, isError })).toBe(support)
	})
})
