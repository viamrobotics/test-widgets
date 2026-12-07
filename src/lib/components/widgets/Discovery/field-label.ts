/** The label a field draws under. An attribute called `name` reads as `attributes.name`, so it is not taken for the variant's own name. */
export function fieldLabel(key: string): string {
	return key === 'name' ? 'attributes.name' : key
}
