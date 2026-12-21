import { MovementSensorClient, MovementSensorProperties } from '@viamrobotics/sdk'
import { stageQuery } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'

type SupportFlags = Partial<
	Pick<
		MovementSensorProperties,
		| 'angularVelocitySupported'
		| 'compassHeadingSupported'
		| 'linearAccelerationSupported'
		| 'linearVelocitySupported'
		| 'orientationSupported'
		| 'positionSupported'
	>
>

/** Stages a getProperties read that supports every call, apart from the flags `overrides` sets. */
export function stageProperties(overrides: SupportFlags = {}) {
	stageQuery(MovementSensorClient, 'getProperties', {
		data: new MovementSensorProperties({
			angularVelocitySupported: true,
			compassHeadingSupported: true,
			linearAccelerationSupported: true,
			linearVelocitySupported: true,
			orientationSupported: true,
			positionSupported: true,
			...overrides,
		}),
	})
}
