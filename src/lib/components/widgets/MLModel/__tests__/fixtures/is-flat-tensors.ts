import type { FlatTensors } from '@viamrobotics/sdk'

/** Whether `value` is a name-indexed map of tensors. */
export function isFlatTensors(value: unknown): value is FlatTensors {
	return typeof value === 'object' && value !== null && 'tensors' in value
}
