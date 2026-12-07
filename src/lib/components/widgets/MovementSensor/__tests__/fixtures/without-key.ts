/** A copy of `value` with `key` removed. */
export function without<TValue extends object>(value: TValue, key: keyof TValue): TValue {
	const copy = { ...value }
	Reflect.deleteProperty(copy, key)
	return copy
}
