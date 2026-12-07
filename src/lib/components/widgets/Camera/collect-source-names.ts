import type { NamedImageSource } from './named-image-source.ts'

/** Extract unique, non-empty source names from a GetImages response. */
export function collectSourceNames(images: NamedImageSource[]): string[] {
	return [...new Set(images.map((img) => img.sourceName).filter(Boolean))]
}
