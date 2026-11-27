import { describe, expect, it } from 'vitest'

import type { TensorDataType } from '../tensor-data-type'

import { buildFlatTensors } from '../build-flat-tensors'

interface Row {
	dataType: TensorDataType
	values: number[]
	tensorCase: string
	data: Uint8Array | number[] | bigint[]
}

describe('buildFlatTensors', () => {
	it.each<Row>([
		{
			dataType: 'int8',
			values: [-1, 2, 127, -128],
			tensorCase: 'int8Tensor',
			data: Uint8Array.from([255, 2, 127, 128]),
		},
		{
			dataType: 'uint8',
			values: [0, 2, 255],
			tensorCase: 'uint8Tensor',
			data: Uint8Array.from([0, 2, 255]),
		},
		{ dataType: 'int16', values: [-1, 2], tensorCase: 'int16Tensor', data: [-1, 2] },
		{ dataType: 'uint16', values: [1, 65_535], tensorCase: 'uint16Tensor', data: [1, 65_535] },
		{ dataType: 'int32', values: [-1, 2], tensorCase: 'int32Tensor', data: [-1, 2] },
		{
			dataType: 'uint32',
			values: [1, 4_294_967_295],
			tensorCase: 'uint32Tensor',
			data: [1, 4_294_967_295],
		},
		{ dataType: 'int64', values: [-1, 2], tensorCase: 'int64Tensor', data: [-1n, 2n] },
		{ dataType: 'uint64', values: [1, 2], tensorCase: 'uint64Tensor', data: [1n, 2n] },
		{ dataType: 'float32', values: [1.5, 2], tensorCase: 'floatTensor', data: [1.5, 2] },
		{ dataType: 'float64', values: [1.5, 2], tensorCase: 'doubleTensor', data: [1.5, 2] },
	])('sends $dataType values in the $tensorCase case', ({ dataType, values, tensorCase, data }) => {
		const flat = buildFlatTensors([
			{ name: 'in', dataType, shape: [BigInt(values.length)], values },
		])

		expect(flat.tensors['in']?.tensor.case).toBe(tensorCase)
		expect(flat.tensors['in']?.tensor.value?.data).toStrictEqual(data)
	})

	it('keeps each tensor shape', () => {
		const flat = buildFlatTensors([
			{ name: 'in', dataType: 'float32', shape: [2n, 2n], values: [1, 2, 3, 4] },
		])

		expect(flat.tensors['in']?.shape).toEqual([2n, 2n])
	})

	it('names each tensor in one set', () => {
		const flat = buildFlatTensors([
			{ name: 'image', dataType: 'uint8', shape: [1n], values: [1] },
			{ name: 'mask', dataType: 'float32', shape: [1n], values: [2] },
		])

		expect(Object.keys(flat.tensors)).toEqual(['image', 'mask'])
	})

	it('refuses a value that does not fit its tensor type', () => {
		expect(() =>
			buildFlatTensors([{ name: 'in', dataType: 'uint8', shape: [1n], values: [256] }])
		).toThrow('Input values do not fit their tensor type')
	})
})
