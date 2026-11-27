import type { JsonValue } from '@viamrobotics/sdk'

/** A JSON object, the shape of a config's attributes. */
export interface JsonObject {
	[key: string]: JsonValue
}

const isJsonObject = (value: JsonValue): value is JsonObject =>
	typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Flattens nested objects to dotted keys. Arrays stay whole as one value, and an empty nested
 * object stays as an empty object under its key. When a dotted key and a nested path land on the
 * same path, the first writer keeps it and each later value gets its own field, `<path> (2)`,
 * `<path> (3)`, and so on, so no value is lost.
 */
export const flattenAttributes = (attributes: JsonObject): Record<string, JsonValue> => {
	const flat: Record<string, JsonValue> = {}

	const freePath = (path: string) => {
		if (!Object.hasOwn(flat, path)) return path
		let count = 2
		while (Object.hasOwn(flat, `${path} (${count})`)) count += 1
		return `${path} (${count})`
	}

	const visit = (object: JsonObject, prefix: string) => {
		for (const [key, value] of Object.entries(object)) {
			const path = prefix === '' ? key : `${prefix}.${key}`
			if (isJsonObject(value) && Object.keys(value).length > 0) {
				visit(value, path)
			} else {
				flat[freePath(path)] = value
			}
		}
	}

	visit(attributes, '')
	return flat
}
