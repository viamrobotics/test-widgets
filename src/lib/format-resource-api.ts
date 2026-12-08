import type { ResourceName } from '@viamrobotics/sdk'

export function formatResourceAPI({ namespace, type, subtype }: ResourceName) {
	return `${namespace}:${type}:${subtype}`
}
