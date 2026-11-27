import type { FlatTensors } from '@viamrobotics/sdk'

import { describe, expect, it } from 'vitest'

import { describeOutputTensors } from '../describe-output-tensors'

const isFlatTensors = (value: unknown): value is FlatTensors =>
	typeof value === 'object' && value !== null && 'tensors' in value

const flatTensorsOf = (tensors: object): FlatTensors => {
	const output: unknown = { tensors }
	if (!isFlatTensors(output)) throw new Error('Output tensors are not a name-indexed map')
	return output
}

const outputOf = (tensorCase: string | undefined, data: unknown, shape: bigint[]): FlatTensors =>
	flatTensorsOf({ out: { shape, tensor: { case: tensorCase, value: { data } } } })

const floatOutput = (data: number[]): FlatTensors =>
	outputOf('floatTensor', data, [BigInt(data.length)])

const countingTo = (count: number): number[] =>
	Array.from({ length: count }, (_, index) => index + 1)

describe('describeOutputTensors', () => {
	it.each([
		{ tensorCase: 'int8Tensor', dataType: 'int8' },
		{ tensorCase: 'uint8Tensor', dataType: 'uint8' },
		{ tensorCase: 'int16Tensor', dataType: 'int16' },
		{ tensorCase: 'uint16Tensor', dataType: 'uint16' },
		{ tensorCase: 'int32Tensor', dataType: 'int32' },
		{ tensorCase: 'uint32Tensor', dataType: 'uint32' },
		{ tensorCase: 'int64Tensor', dataType: 'int64' },
		{ tensorCase: 'uint64Tensor', dataType: 'uint64' },
		{ tensorCase: 'floatTensor', dataType: 'float32' },
		{ tensorCase: 'doubleTensor', dataType: 'float64' },
		{ tensorCase: undefined, dataType: '-' },
	])('names the $tensorCase case $dataType', ({ tensorCase, dataType }) => {
		const [row] = describeOutputTensors(outputOf(tensorCase, [], [0n]))

		expect(row?.dataType).toBe(dataType)
		expect(row?.summary.dataType).toBe(dataType)
	})

	it('reads int8 bytes back as signed values', () => {
		const [row] = describeOutputTensors(outputOf('int8Tensor', new Uint8Array([255, 128, 5]), [3n]))

		expect(row?.preview).toBe('-1, -128, 5')
		expect(row?.summary.data).toEqual([-1, -128, 5])
	})

	it('writes a non-finite value into the preview as its text', () => {
		const [row] = describeOutputTensors(floatOutput([Number.NaN, Infinity, 1]))

		expect(row?.preview).toBe('NaN, Infinity, 1')
	})

	it('writes a non-finite value into the copied summary as its text', () => {
		const [row] = describeOutputTensors(floatOutput([Number.NaN, Infinity, 1]))

		expect(row?.summary.data).toEqual(['NaN', 'Infinity', 1])
	})

	it.each(['int64Tensor', 'uint64Tensor'])(
		'writes %s values into the summary as text',
		(tensorCase) => {
			const [row] = describeOutputTensors(outputOf(tensorCase, [1n, 9_007_199_254_740_993n], [2n]))

			expect(row?.summary.data).toEqual(['1', '9007199254740993'])
		}
	)

	it('cuts the preview at eight values with an ellipsis', () => {
		const [row] = describeOutputTensors(floatOutput(countingTo(10)))

		expect(row?.preview).toBe('1, 2, 3, 4, 5, 6, 7, 8, …')
	})

	it('keeps the whole summary when the preview is cut', () => {
		const [row] = describeOutputTensors(floatOutput(countingTo(10)))

		expect(row?.summary.data).toEqual(countingTo(10))
	})

	it('shows exactly eight values without an ellipsis', () => {
		const [row] = describeOutputTensors(floatOutput(countingTo(8)))

		expect(row?.preview).toBe('1, 2, 3, 4, 5, 6, 7, 8')
	})

	it('previews an empty tensor as a dash', () => {
		const [row] = describeOutputTensors(floatOutput([]))

		expect(row?.preview).toBe('-')
	})

	it('writes the shape as comma separated extents', () => {
		const [row] = describeOutputTensors(outputOf('floatTensor', countingTo(10), [1n, 10n]))

		expect(row?.shape).toBe('1, 10')
		expect(row?.summary.shape).toEqual([1, 10])
	})

	it('reads a scalar shape as a dash', () => {
		const [row] = describeOutputTensors(outputOf('floatTensor', [2.5], []))

		expect(row?.shape).toBe('-')
	})

	it.each([
		{ label: 'no output', input: undefined },
		{ label: 'an output with no tensors', input: flatTensorsOf({}) },
	])('returns no rows for $label', ({ input }) => {
		expect(describeOutputTensors(input)).toEqual([])
	})

	it('names each row by its tensor', () => {
		const [row] = describeOutputTensors(floatOutput([1]))

		expect(row?.name).toBe('out')
	})
})
