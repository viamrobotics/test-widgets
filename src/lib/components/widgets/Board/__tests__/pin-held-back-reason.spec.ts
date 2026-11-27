import { describe, expect, it } from 'vitest'

import { MISSING_HOST_PIN_REASON, missingPinReason, PIN_BUSY_REASON } from '../pin-held-back-reason'

describe('missingPinReason', () => {
	it('points a widget with its own Pin field at that field', () => {
		expect(missingPinReason(true)).toBe('Enter a pin.')
	})

	it('points a widget without a Pin field at the Pin field above', () => {
		expect(missingPinReason(false)).toBe('Enter a pin in the Pin field above.')
		expect(missingPinReason(false)).toBe(MISSING_HOST_PIN_REASON)
	})
})

describe('PIN_BUSY_REASON', () => {
	it('tells the person to wait for the call in flight', () => {
		expect(PIN_BUSY_REASON).toBe('Wait for the call in flight on this pin to finish.')
	})
})
