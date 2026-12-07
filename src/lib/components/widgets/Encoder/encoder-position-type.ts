import { EncoderPositionType, type EncoderProperties } from '@viamrobotics/sdk'

export type PositionTypeArgs = [positionType: EncoderPositionType]

export type EncoderPositionReading = [position: number, positionType: EncoderPositionType]

/**
 * Picks the position type to request from an encoder based on its properties.
 * @param properties - The encoder's reported properties, if loaded.
 * @returns A single-element argument tuple for `getPosition`.
 * @example buildEncoderPositionArgs({ angleDegreesSupported: true }) // [EncoderPositionType.ANGLE_DEGREES]
 */
export function buildEncoderPositionArgs(
	properties: EncoderProperties | undefined
): PositionTypeArgs {
	if (!properties) {
		return [EncoderPositionType.UNSPECIFIED]
	}

	const { angleDegreesSupported, ticksCountSupported } = properties

	if (angleDegreesSupported) {
		return [EncoderPositionType.ANGLE_DEGREES]
	}

	if (ticksCountSupported) {
		return [EncoderPositionType.TICKS_COUNT]
	}

	return [EncoderPositionType.UNSPECIFIED]
}

export const POSITION_TYPE_ITEMS = [
	{ value: String(EncoderPositionType.UNSPECIFIED), label: 'Unspecified' },
	{ value: String(EncoderPositionType.TICKS_COUNT), label: 'Ticks count' },
	{ value: String(EncoderPositionType.ANGLE_DEGREES), label: 'Angle degrees' },
]
