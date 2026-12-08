import type { ResourceName } from '@viamrobotics/sdk'

import { formatResourceAPI } from './format-resource-api.ts'
import { ResourceTriplets } from './resource-triplet.ts'

const knownResources = new Set<string>(Object.values(ResourceTriplets))

/** Whether a resource's API is a recognized Viam resource triplet. */
export function isKnownResource(resource: ResourceName): boolean {
	return knownResources.has(formatResourceAPI(resource))
}
