import type { JsonValue } from '@viamrobotics/sdk'

import { isEqual } from 'lodash-es'

import type { DiscoveredResource } from './group-discoveries'

import { flattenAttributes, type JsonObject } from './flatten-attributes'

export interface VariantField {
	key: string
	values: JsonValue[]
	/** True when some variant lacks the field. */
	hasAbsent: boolean
	/** True when the flattened values differ across variants, or some variant lacks the field. */
	isControl: boolean
}

/** The flattened attributes of one variant. */
export function variantAttributes(variant: DiscoveredResource['variants'][number]) {
	const attributes = variant.attributes?.toJson()
	return flattenAttributes(isJsonObject(attributes) ? attributes : {})
}

/** One field per flattened attribute key, with its distinct values in first-seen order. */
export function variantFields(resource: DiscoveredResource): VariantField[] {
	const fields = new Map<string, JsonValue[]>()
	const flattened = resource.variants.map((variant) => variantAttributes(variant))

	for (const attributes of flattened) {
		for (const [key, value] of Object.entries(attributes)) {
			const values = fields.get(key) ?? []
			if (!values.some((seen) => isEqual(seen, value))) values.push(value)
			fields.set(key, values)
		}
	}

	const result: VariantField[] = []
	for (const [key, values] of fields) {
		let hasAbsent = false
		for (const attributes of flattened) {
			if (!Object.hasOwn(attributes, key)) hasAbsent = true
		}
		result.push({ key, values, hasAbsent, isControl: values.length > 1 || hasAbsent })
	}
	return result
}

function isJsonObject(value: JsonValue | undefined): value is JsonObject {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}
