/** Every fit, for a stream or an image. */
export const MEDIA_FITS: readonly MediaFit[] = ['keep-ratio', 'fit', 'stretch', 'crop']

/** A canvas or a map re-renders at its box size, so only these two mean anything there. */
export const CANVAS_FITS: readonly MediaFit[] = ['keep-ratio', 'fit']

export const MEDIA_FIT_LABELS: Record<MediaFit, string> = {
	'keep-ratio': 'Keep ratio',
	fit: 'Fit',
	stretch: 'Stretch',
	crop: 'Crop to fill',
}

/** Applied to the media box's children, so the element the host's snippet renders takes it. */
export const OBJECT_FIT_CLASSES: Record<MediaFit, string | undefined> = {
	'keep-ratio': undefined,
	fit: '*:object-contain',
	stretch: '*:object-fill',
	crop: '*:object-cover',
}

const mediaFitSet: ReadonlySet<unknown> = new Set(MEDIA_FITS)

/** How the media fills its box: at its own ratio, or filling the frame's height. */
export type MediaFit = 'keep-ratio' | 'fit' | 'stretch' | 'crop'

export function isMediaFit(value: unknown): value is MediaFit {
	return mediaFitSet.has(value)
}
