import type { commonApi } from '@viamrobotics/sdk'

/** The `capturedAt` of `metadata`, failing when it has none. */
export function capturedAtOf(metadata: commonApi.ResponseMetadata) {
	if (metadata.capturedAt === undefined) throw new Error('ResponseMetadata built no capturedAt')
	return metadata.capturedAt
}
