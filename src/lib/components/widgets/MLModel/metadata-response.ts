import type { Metadata } from '@viamrobotics/sdk'

export interface MetadataResponse {
	metadata?: Metadata
}

export function isMetadataResponse(value: unknown): value is MetadataResponse {
	return typeof value === 'object' && value !== null && 'metadata' in value
}
