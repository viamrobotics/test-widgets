import type { Resource } from '@viamrobotics/sdk'

import { MLModelClient } from '@viamrobotics/sdk'
import {
	type QueryData,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'

export class MLModelResource extends MLModelClient {
	async doCommand(): ReturnType<Resource['doCommand']> {
		return {}
	}

	async getStatus(): ReturnType<Resource['getStatus']> {
		return {}
	}
}

type MetadataResponse = QueryData<MLModelResource, 'metadata'>

function isMetadataResponse(value: object): value is MetadataResponse {
	return 'metadata' in value
}

export function stageMetadata(metadata: object): void {
	const response = { metadata }
	if (!isMetadataResponse(response)) throw new Error('Metadata is not a metadata response')
	stageQuery(MLModelResource, 'metadata', { data: response })
}

export function stageMetadataError(error: Error): void {
	stageQuery(MLModelResource, 'metadata', { error })
}
