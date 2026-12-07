export const DEFAULT_CODEC = 'pcm16'

const CODEC_FORMATS: Record<string, CodecFormat> = {
	mp3: { extensions: ['mp3'], mimeTypes: ['audio/mpeg', 'audio/mp3'] },
	wav: { extensions: ['wav'], mimeTypes: ['audio/wav', 'audio/x-wav'] },
	aac: { extensions: ['aac'], mimeTypes: ['audio/aac'] },
	opus: { extensions: ['ogg'], mimeTypes: ['audio/ogg'] },
	flac: { extensions: ['flac'], mimeTypes: ['audio/flac', 'audio/x-flac'] },
	// Raw PCM formats have no standard MIME type, so they map by file extension.
	pcm16: { extensions: ['pcm16'], mimeTypes: [] },
	pcm32: { extensions: ['pcm32'], mimeTypes: [] },
	pcm32_float: { extensions: ['pcm32_float'], mimeTypes: [] },
}

const entries = Object.entries(CODEC_FORMATS)

const MIME_TO_CODEC: Record<string, string> = {}
for (const [codec, format] of entries) {
	for (const mime of format.mimeTypes) {
		MIME_TO_CODEC[mime] = codec
	}
}

const EXTENSION_TO_CODEC: Record<string, string> = {}
for (const [codec, format] of entries) {
	if (format.mimeTypes.length > 0) continue
	for (const extension of format.extensions) {
		EXTENSION_TO_CODEC[extension] = codec
	}
}

interface CodecFormat {
	// Without the dot.
	extensions: string[]
	mimeTypes: string[]
}

/**
 * The codec an audio file holds, read from its MIME type, then an `audio/<extension>` type,
 * then its extension.
 *
 * @returns The codec, or `undefined` when the file is not a format Play accepts.
 */
export function codecFromFile(file: File): string | undefined {
	const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
	// Own keys only: an extension such as `constructor` would otherwise match the object's prototype.
	function own(table: Record<string, string>, key: string) {
		return Object.hasOwn(table, key) ? table[key] : undefined
	}

	return (
		own(MIME_TO_CODEC, file.type) ??
		own(MIME_TO_CODEC, `audio/${extension}`) ??
		own(EXTENSION_TO_CODEC, extension)
	)
}

/**
 * The `accept` value of a file input that offers `codecs`: each codec's extensions and MIME
 * types. Codecs this module does not know add nothing.
 *
 * @returns The comma-separated list, or `undefined` when no offered codec is known, so the
 *   input accepts any file.
 */
export function acceptForCodecs(codecs: string[]): string | undefined {
	const tokens: string[] = []
	for (const codec of codecs) {
		const format = CODEC_FORMATS[codec]
		if (format === undefined) continue
		for (const extension of format.extensions) {
			tokens.push(`.${extension}`)
		}
		tokens.push(...format.mimeTypes)
	}

	return tokens.length === 0 ? undefined : tokens.join(',')
}
