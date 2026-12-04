import { describe, expect, it } from 'vitest'

import {
	DEFAULT_TENSOR_DATA_TYPE,
	isIntegerDataType,
	isTensorDataType,
	TENSOR_DATA_TYPES,
	type TensorDataType,
} from '../tensor-data-type'

describe('tensor data types', () => {
	it('lists the ten types the Select offers, in order', () => {
		expect(TENSOR_DATA_TYPES).toEqual([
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
		])
	})

	it('defaults to float32', () => {
		expect(DEFAULT_TENSOR_DATA_TYPE).toBe('float32')
	})
})

describe('isTensorDataType', () => {
	it.each(['int8', 'uint64', 'float32', 'float64'])('accepts %s', (name) => {
		expect(isTensorDataType(name)).toBe(true)
	})

	it.each(['', 'bfloat16', 'Int8', 'float', 'string'])('rejects "%s"', (name) => {
		expect(isTensorDataType(name)).toBe(false)
	})
})

describe('isIntegerDataType', () => {
	it.each<{ dataType: TensorDataType; isInteger: boolean }>([
		{ dataType: 'int8', isInteger: true },
		{ dataType: 'uint8', isInteger: true },
		{ dataType: 'int16', isInteger: true },
		{ dataType: 'uint16', isInteger: true },
		{ dataType: 'int32', isInteger: true },
		{ dataType: 'uint32', isInteger: true },
		{ dataType: 'int64', isInteger: true },
		{ dataType: 'uint64', isInteger: true },
		{ dataType: 'float32', isInteger: false },
		{ dataType: 'float64', isInteger: false },
	])('answers $isInteger for $dataType', ({ dataType, isInteger }) => {
		expect(isIntegerDataType(dataType)).toBe(isInteger)
	})
})
