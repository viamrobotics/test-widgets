const EXTENSION_BY_MIME_SUBTYPE = new Map([
	['jpeg', 'jpg'],
	['png', 'png'],
	['webp', 'webp'],
	['gif', 'gif'],
	['pcd', 'pcd'],
])

const FALLBACK_EXTENSION = 'bin'

/** The subtype of a MIME type, without its `;` parameters, such as `webp` for `image/webp; q=0.8`. */
const readSubtype = (mimeType: string): string => {
	const [essence = ''] = mimeType.split(';')
	return essence.split('/').at(1)?.trim().toLowerCase() ?? ''
}

/**
 * The download name for a saved frame: `<label>-<ISO time>.<extension>`.
 * The time's colons become dashes, because some file systems reject a colon in a file name.
 */
export const screenshotFileName = (label: string, mimeType: string, date: Date): string => {
	const extension = EXTENSION_BY_MIME_SUBTYPE.get(readSubtype(mimeType)) ?? FALLBACK_EXTENSION
	const time = date.toISOString().replaceAll(':', '-')
	return `${label}-${time}.${extension}`
}
