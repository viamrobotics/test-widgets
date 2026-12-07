import type { appRobotApi } from '@viamrobotics/sdk'

import { DiscoveryClient } from '@viamrobotics/sdk'
import { stageQuery } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'

/** Stages the component configs `DiscoverResources` returns. */
export function stageDiscovery(data: appRobotApi.ComponentConfig[]) {
	stageQuery(DiscoveryClient, 'discoverResources', { data })
}
