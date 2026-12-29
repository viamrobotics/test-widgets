/**
 * The text with the most characters, or an empty string for an empty list. In a monospace font it is
 * also the widest, so controls that each hold room for it all get the same width.
 */
export function findLongestText(texts: readonly string[]): string {
	let longest = ''
	for (const text of texts) {
		if (text.length > longest.length) longest = text
	}

	return longest
}
