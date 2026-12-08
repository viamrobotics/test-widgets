export const TENSOR_DATA_TYPES = [
	'int8',
	'uint8',
	'int16',
	'uint16',
	'int32',
	'uint32',
	'int64',
	'uint64',
	'float32',
	'float64',
] as const

export const DEFAULT_TENSOR_DATA_TYPE: TensorDataType = 'float32'

// A `ReadonlySet<string>` takes any string, where the tuple's `includes` and the lint fixer's rewrite of `some` both reject one.
const tensorDataTypeNames: ReadonlySet<string> = new Set(TENSOR_DATA_TYPES)

export type TensorDataType = (typeof TENSOR_DATA_TYPES)[number]

export function isTensorDataType(value: string): value is TensorDataType {
	return tensorDataTypeNames.has(value)
}

export function isIntegerDataType(dataType: TensorDataType): boolean {
	return dataType !== 'float32' && dataType !== 'float64'
}
