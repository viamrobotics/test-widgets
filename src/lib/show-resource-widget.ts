import type { ResourceName } from '@viamrobotics/sdk'

import { formatResourceAPI } from './format-resource-api.ts'
import { ResourceTriplets } from './resource-triplet.ts'

const hiddenResources = new Set<string>([
	ResourceTriplets.DataManager,
	ResourceTriplets.Motion,
	ResourceTriplets.Sensors,
	ResourceTriplets.Shell,
])

/** Whether the control view should surface a card for this resource. */
export function showResourceWidget(resource: ResourceName): boolean {
	return resource.namespace !== 'rdk-internal' && !hiddenResources.has(formatResourceAPI(resource))
}
