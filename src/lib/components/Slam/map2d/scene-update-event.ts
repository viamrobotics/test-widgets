import type { MapPoint } from './map-pose'

export interface SceneUpdateEvent {
	radius: number
	center: MapPoint
}
