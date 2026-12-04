import { EncoderPositionType, EncoderProperties } from '@viamrobotics/sdk'
import { describe, expect, it } from 'vitest'

import { getEncoderPositionArgs } from '../encoder-position-type'

const supports = (angleDegreesSupported: boolean, ticksCountSupported: boolean) =>
	new EncoderProperties({ angleDegreesSupported, ticksCountSupported })

describe('getEncoderPositionArgs', () => {
	it.each([
		{
			name: 'angle and ticks',
			properties: supports(true, true),
			expected: [EncoderPositionType.ANGLE_DEGREES],
		},
		{
			name: 'ticks only',
			properties: supports(false, true),
			expected: [EncoderPositionType.TICKS_COUNT],
		},
		{
			name: 'angle only',
			properties: supports(true, false),
			expected: [EncoderPositionType.ANGLE_DEGREES],
		},
		{
			name: 'neither',
			properties: supports(false, false),
			expected: [EncoderPositionType.UNSPECIFIED],
		},
		{
			name: 'no properties yet',
			properties: undefined,
			expected: [EncoderPositionType.UNSPECIFIED],
		},
	])('requests $expected for an encoder with $name', ({ properties, expected }) => {
		expect(getEncoderPositionArgs(properties)).toEqual(expected)
	})
})
