import { describe, expect, it } from 'vitest'

import {
	DEFAULT_SERVO_MAX_DEGREES,
	effectiveServoMax,
	resolveServoRange,
	SERVO_MAX_DEGREES_CAP,
} from '../servo-angle-limits'

describe('resolveServoRange', () => {
	it.each([
		{ minDegrees: undefined, maxDegrees: undefined, expected: { min: 0, max: undefined } },
		{ minDegrees: 30, maxDegrees: 90, expected: { min: 30, max: 90 } },
		{ minDegrees: 0, maxDegrees: 360, expected: { min: 0, max: 360 } },
		{ minDegrees: 30, maxDegrees: undefined, expected: { min: 30, max: undefined } },
		{ minDegrees: undefined, maxDegrees: 90, expected: { min: 0, max: 90 } },
	])(
		'keeps the pair $minDegrees to $maxDegrees as given',
		({ minDegrees, maxDegrees, expected }) => {
			expect(resolveServoRange(minDegrees, maxDegrees)).toEqual(expected)
		}
	)

	it.each([
		{ minDegrees: 100, maxDegrees: 50, why: 'min above max' },
		{ minDegrees: 90, maxDegrees: 90, why: 'min equal to max' },
	])('ignores the whole pair $minDegrees to $maxDegrees for $why', ({ minDegrees, maxDegrees }) => {
		expect(resolveServoRange(minDegrees, maxDegrees)).toEqual({ min: 0, max: undefined })
	})

	it.each([
		{ minDegrees: -5, maxDegrees: 90, expected: { min: 0, max: 90 }, why: 'a negative min' },
		{
			minDegrees: 360,
			maxDegrees: undefined,
			expected: { min: 0, max: undefined },
			why: 'a min of 360',
		},
		{ minDegrees: Number.NaN, maxDegrees: 90, expected: { min: 0, max: 90 }, why: 'a NaN min' },
		{ minDegrees: 30, maxDegrees: 0, expected: { min: 30, max: undefined }, why: 'a max of 0' },
		{
			minDegrees: 30,
			maxDegrees: 361,
			expected: { min: 30, max: undefined },
			why: 'a max past 360',
		},
		{
			minDegrees: 30,
			maxDegrees: Number.POSITIVE_INFINITY,
			expected: { min: 30, max: undefined },
			why: 'an infinite max',
		},
	])('ignores only the value out of range for $why', ({ minDegrees, maxDegrees, expected }) => {
		expect(resolveServoRange(minDegrees, maxDegrees)).toEqual(expected)
	})
})

describe('effectiveServoMax', () => {
	it.each([
		{ range: { min: 0, max: 90 }, fallback: 250, expected: 90, why: 'the configured max wins' },
		{
			range: { min: 0, max: undefined },
			fallback: undefined,
			expected: DEFAULT_SERVO_MAX_DEGREES,
			why: 'no fallback reads 180',
		},
		{
			range: { min: 0, max: undefined },
			fallback: 250,
			expected: 250,
			why: 'the fallback applies without a configured max',
		},
		{
			range: { min: 200, max: undefined },
			fallback: 100,
			expected: 201,
			why: 'a fallback below min keeps one degree of span',
		},
		{
			range: { min: 0, max: undefined },
			fallback: 500,
			expected: SERVO_MAX_DEGREES_CAP,
			why: 'a fallback past the cap stops at 360',
		},
		{
			range: { min: 359, max: undefined },
			fallback: 100,
			expected: SERVO_MAX_DEGREES_CAP,
			why: 'the span never passes 360',
		},
	])('returns $expected where $why', ({ range, fallback, expected }) => {
		expect(effectiveServoMax(range, fallback)).toBe(expected)
	})
})
