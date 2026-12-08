import { EncoderProperties } from '@viamrobotics/sdk'

/** Encoder properties with the given position types supported. */
export function supports(angleDegreesSupported: boolean, ticksCountSupported: boolean) {
	return new EncoderProperties({ angleDegreesSupported, ticksCountSupported })
}
