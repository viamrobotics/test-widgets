import type { Object3D } from 'three'

/** A three object that carries uikit's reactive properties. */
export interface UikitObject extends Object3D {
	properties: { value: Record<string, unknown> }
}

/** Whether `object` carries uikit's reactive properties. */
export function isUikitObject(object: Object3D): object is UikitObject {
	return (
		'properties' in object &&
		typeof object.properties === 'object' &&
		object.properties !== null &&
		'value' in object.properties &&
		typeof object.properties.value === 'object' &&
		object.properties.value !== null
	)
}
