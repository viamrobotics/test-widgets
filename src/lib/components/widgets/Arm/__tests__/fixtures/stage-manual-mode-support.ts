import { armApi, ArmClient } from '@viamrobotics/sdk'
import { stageQuery } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'

/** Stages the arm's properties with manual mode support set to `supportManualMode`. */
export function stageManualModeSupport(supportManualMode: boolean) {
	stageQuery(ArmClient, 'getProperties', {
		data: new armApi.GetPropertiesResponse({ supportManualMode }),
	})
}
