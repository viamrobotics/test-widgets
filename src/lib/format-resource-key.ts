import type { ResourceName } from '@viamrobotics/sdk'

import { formatResourceAPI } from './format-resource-api.ts'

export function formatResourceKey(name: ResourceName) {
	return `${formatResourceAPI(name)}/${name.name}`
}
