/**
 * The heading of a custom control: the last part of its model triplet and "Control". A missing
 * model, or a blank last part, reads "Custom control".
 */
export function customControlTitle(model: string | undefined): string {
	const name = model?.split(':').at(-1)?.trim()
	return name ? `${name} Control` : 'Custom control'
}
