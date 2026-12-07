import type { PointCloudObject } from '@viamrobotics/sdk'

export interface ObjectsScene {
	objects: PointCloudObject[]
	backdrop: Uint8Array | undefined
}
