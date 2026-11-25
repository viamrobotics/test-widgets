import { describe, expect, it } from 'vitest'

import { formatPositionReadout, formatPowerReadout, MISSING_VALUE } from '../motor-readout-format'

describe('formatPowerReadout', () => {
	it.each([
		{ fraction: 0.5, text: '50.0%' },
		{ fraction: 1, text: '100.0%' },
		{ fraction: 0, text: '0.0%' },
		{ fraction: 0.12345, text: '12.3%' },
		{ fraction: -0.25, text: '-25.0%' },
	])('reads $text for a powered motor at a fraction of $fraction', ({ fraction, text }) => {
		expect(formatPowerReadout(true, fraction)).toBe(text)
	})

	it('reads the missing value for a motor that is not powered, whatever the fraction', () => {
		expect(formatPowerReadout(false, 0.5)).toBe(MISSING_VALUE)
	})
})

describe('formatPositionReadout', () => {
	it.each([
		{ revolutions: 12.5, text: '12.5000' },
		{ revolutions: 0, text: '0.0000' },
		{ revolutions: -12.5, text: '-12.5000' },
		{ revolutions: 1.23456, text: '1.2346' },
		{ revolutions: -12345.6789, text: '-12345.6789' },
	])('reads $text for $revolutions revolutions', ({ revolutions, text }) => {
		expect(formatPositionReadout(revolutions)).toBe(text)
	})
})

describe('MISSING_VALUE', () => {
	it('is a dash', () => {
		expect(MISSING_VALUE).toBe('-')
	})
})
