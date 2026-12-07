import type { NamedImageSource } from './named-image-source.ts'

/**
 * Pick the image whose `sourceName` matches the given source, falling back to
 * the first image.
 */
export function pickImageForSource<T extends NamedImageSource>(
	images: T[] | undefined,
	sourceName: string
): T | undefined {
	if (!images || images.length === 0) {
		return undefined
	}

	if (!sourceName) {
		return images[0]
	}

	return images.find((img) => img.sourceName === sourceName) ?? images[0]
}
