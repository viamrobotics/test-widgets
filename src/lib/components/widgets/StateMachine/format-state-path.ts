/** A state path as one string, `idle` or `playing.wait-human-move`. Empty reads as `undefined`. */
export function formatStatePath(path: readonly string[]): string | undefined {
	return path.length === 0 ? undefined : path.join('.')
}
