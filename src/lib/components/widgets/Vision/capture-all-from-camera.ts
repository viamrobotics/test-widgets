import type { VisionClient } from '@viamrobotics/sdk'

type VisionProperties = Awaited<ReturnType<VisionClient['getProperties']>>

export interface ReturnFlag {
	value: string
	label: string
	/** `undefined` until GetProperties answers. */
	isSupported: (properties: VisionProperties | undefined) => boolean | undefined
}

// GetProperties reports no image capability, so an image is always supported.
export const imageFlag: ReturnFlag = { value: 'image', label: 'Image', isSupported: () => true }

export const detectionsFlag: ReturnFlag = {
	value: 'detections',
	label: 'Detections',
	isSupported: (properties) => properties?.detectionsSupported,
}

export const classificationsFlag: ReturnFlag = {
	value: 'classifications',
	label: 'Classifications',
	isSupported: (properties) => properties?.classificationsSupported,
}

export const objectPointCloudsFlag: ReturnFlag = {
	value: 'object-point-clouds',
	label: 'Object point clouds',
	isSupported: (properties) => properties?.objectPointCloudsSupported,
}

export const detections3dFlag: ReturnFlag = {
	value: 'detections-3d',
	label: '3D detections',
	isSupported: (properties) => properties?.detections3dSupported,
}

export const returnFlags = [
	imageFlag,
	detectionsFlag,
	classificationsFlag,
	objectPointCloudsFlag,
	detections3dFlag,
]
