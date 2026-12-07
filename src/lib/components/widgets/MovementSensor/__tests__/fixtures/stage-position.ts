import { type commonApi, MovementSensorClient, MovementSensorPosition } from '@viamrobotics/sdk'
import { stageQuery } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'

/** Stages a getPosition read at `coordinate`, 12 m up. */
export function stagePosition(coordinate: commonApi.GeoPoint) {
	stageQuery(MovementSensorClient, 'getPosition', {
		data: new MovementSensorPosition({ coordinate, altitudeM: 12 }),
	})
}
