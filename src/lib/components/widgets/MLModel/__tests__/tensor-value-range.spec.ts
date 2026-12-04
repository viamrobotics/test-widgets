import { describe, expect, it } from 'vitest'

import type { TensorDataType } from '../tensor-data-type'

import { isInTensorRange, tensorValueRange } from '../tensor-value-range'

describe('tensorValueRange', () => {
	it.each<{ dataType: TensorDataType; min: number; max: number }>([
		{ dataType: 'int8', min: -128, max: 127 },
		{ dataType: 'uint8', min: 0, max: 255 },
		{ dataType: 'int16', min: -32_768, max: 32_767 },
		{ dataType: 'uint16', min: 0, max: 65_535 },
		{ dataType: 'int32', min: -2_147_483_648, max: 2_147_483_647 },
		{ dataType: 'uint32', min: 0, max: 4_294_967_295 },
		{ dataType: 'int64', min: -9_007_199_254_740_991, max: 9_007_199_254_740_991 },
		{ dataType: 'uint64', min: 0, max: 9_007_199_254_740_991 },
		{
			dataType: 'float32',
			min: -3.402_823_466_385_288_6e38,
			max: 3.402_823_466_385_288_6e38,
		},
	])('holds $min to $max for $dataType', ({ dataType, min, max }) => {
		expect(tensorValueRange(dataType)).toEqual({ min, max })
	})

	it('has no range for float64', () => {
		expect(tensorValueRange('float64')).toBeUndefined()
	})
})

describe('isInTensorRange', () => {
	it.each<{ value: number; dataType: TensorDataType; isInRange: boolean }>([
		{ value: 127, dataType: 'int8', isInRange: true },
		{ value: 128, dataType: 'int8', isInRange: false },
		{ value: -128, dataType: 'int8', isInRange: true },
		{ value: -129, dataType: 'int8', isInRange: false },
		{ value: 0, dataType: 'uint8', isInRange: true },
		{ value: -1, dataType: 'uint8', isInRange: false },
		{ value: 4e38, dataType: 'float32', isInRange: false },
		{ value: 3.4e38, dataType: 'float32', isInRange: true },
		{ value: 4e38, dataType: 'float64', isInRange: true },
		{ value: -1e300, dataType: 'float64', isInRange: true },
	])('answers $isInRange for $value as $dataType', ({ value, dataType, isInRange }) => {
		expect(isInTensorRange(value, dataType)).toBe(isInRange)
	})
})
