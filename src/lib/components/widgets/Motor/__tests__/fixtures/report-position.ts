import { MotorClient } from '@viamrobotics/sdk'
import { stageQuery } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'

/** Stages the motor's getProperties reply with `positionReporting` set as given. */
export function reportPosition(positionReporting: boolean) {
	stageQuery(MotorClient, 'getProperties', { data: { positionReporting } })
}
