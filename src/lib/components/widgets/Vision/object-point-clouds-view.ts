import type { useWorld } from '@viamrobotics/visualization'
import type { parsePcdInWorker } from '@viamrobotics/visualization/lib'
import type { Matrix4 } from 'three'

export const GEOMETRY_OPACITY = 0.25
export const BACKDROP_OPACITY = 0.3

export type Entity = ReturnType<ReturnType<typeof useWorld>['spawn']>
export type ParsedCloud = Awaited<ReturnType<typeof parsePcdInWorker>>

export interface DrawnGeometry {
	entity: Entity
	/** The geometry's pose in the objects' frame, before the up axis turns it. */
	pose: Matrix4
}

export interface DrawnObject {
	/** `undefined` for an object the service sent no points for. */
	cloud: Entity | undefined
	geometries: DrawnGeometry[]
}
