import type { MovementSensorClient } from '@viamrobotics/sdk'

import { createResourceQuery, type ResourceClientContext } from '@viamrobotics/svelte-sdk'

const READING_BY_FLAG = {
	positionSupported: 'position',
	orientationSupported: 'orientation',
	compassHeadingSupported: 'compass heading',
	linearVelocitySupported: 'linear velocity',
	angularVelocitySupported: 'angular velocity',
	linearAccelerationSupported: 'linear acceleration',
} as const

/**
 * Reads whether the sensor answers one of its calls, so a widget polls only a call the sensor
 * supports. Every widget on one sensor shares the `getProperties` read. Call it during component
 * setup.
 *
 * @param flag The `getProperties` field that reports the widget's call.
 */
export function useMovementSensorSupport(
	client: ResourceClientContext<MovementSensorClient>,
	flag: keyof typeof READING_BY_FLAG
) {
	// The properties do not change while the sensor runs, so they are read once.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })

	return {
		/** List it in the section's queries, so a failed read shows. */
		propertiesQuery,
		/** The text to show in place of the reading while `isUnsupported`. */
		unsupportedMessage: `This movement sensor does not report ${READING_BY_FLAG[flag]}.`,
		/** False until the properties arrive, so the call stays off while support is unknown. */
		get isSupported(): boolean {
			return propertiesQuery.data?.[flag] === true
		},
		/** False until the properties arrive, so nothing reads as unsupported while they load. */
		get isUnsupported(): boolean {
			return propertiesQuery.data?.[flag] === false
		},
	}
}
