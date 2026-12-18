import type { chatModelApi } from '@viamrobotics/sdk'

/** Narrows a ListModels query's data, which the resource query types as unknown. */
export function isModelList(data: unknown): data is chatModelApi.ModelInfo[] {
	return Array.isArray(data)
}
