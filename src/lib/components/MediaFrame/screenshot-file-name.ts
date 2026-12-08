const extensionByMimeSubtype = new Map([
	['jpeg', 'jpg'],
	['png', 'png'],
	['webp', 'webp'],
	['gif', 'gif'],
	['pcd', 'pcd'],
])

const FALLBACK_EXTENSION = 'bin'

/**
 * The download name for a saved frame: `<label>-<ISO time>.<extension>`.
 * The time's colons become dashes, because some file systems reject a colon in a file name.
 */
export function screenshotFileName(label: string, mimeType: string, date: Date): string {
	const extension = extensionByMimeSubtype.get(readSubtype(mimeType)) ?? FALLBACK_EXTENSION
	const time = date.toISOString().replaceAll(':', '-')
	return `${label}-${time}.${extension}`
}

// Returns the subtype without MIME parameters, such as `webp` for `image/webp` with a `q`
// parameter.
function readSubtype(mimeType: string): string {
	const [essence = ''] = mimeType.split(';')
	return essence.split('/').at(1)?.trim().toLowerCase() ?? ''
}
