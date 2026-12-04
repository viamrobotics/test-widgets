/** The label a field draws under. An attribute called `name` reads as `attributes.name`, so it is not taken for the variant's own name. */
export const fieldLabel = (key: string): string => (key === 'name' ? 'attributes.name' : key)
