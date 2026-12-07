/** A caught value as an `Error`, keeping a non-`Error` value as its `cause`. */
export function toError(error: unknown): Error {
	return error instanceof Error ? error : new Error(String(error), { cause: error })
}
