import { describe, expect, it } from 'vitest'

import type { TensorDataType } from '../tensor-data-type'

import {
	isListInRange,
	isWholeNumberList,
	parseNumberList,
	parseTensorData,
	parseTensorShape,
} from '../parse-tensor-input'

describe('parseTensorShape', () => {
	it.each([
		{ text: '', shape: [] },
		{ text: '   ', shape: [] },
		{ text: '5', shape: [5n] },
		{ text: '1, 224, 224, 3', shape: [1n, 224n, 224n, 3n] },
		{ text: ' 2 ,3 ', shape: [2n, 3n] },
		{ text: '0', shape: [0n] },
	])('reads "$text" as the extents $shape', ({ text, shape }) => {
		expect(parseTensorShape(text)).toEqual(shape)
	})

	it.each(['a', '1,,2', '1,', '-1', '1.5', '1 2', '0x10'])('rejects "%s"', (text) => {
		expect(parseTensorShape(text)).toBeUndefined()
	})
})

describe('parseNumberList', () => {
	it.each([
		{ text: '[1]', values: [1] },
		{ text: '[1, 2.5, -3]', values: [1, 2.5, -3] },
		{ text: '[4e2]', values: [400] },
	])('reads $text as $values', ({ text, values }) => {
		expect(parseNumberList(text)).toEqual(values)
	})

	it.each(['', 'abc', '[]', '5', '"a"', '{"a": 1}', '[1, "a"]', '[1, null]', '[1e999]', '[1,'])(
		'rejects "%s"',
		(text) => {
			expect(parseNumberList(text)).toBeUndefined()
		}
	)
})

describe('isWholeNumberList', () => {
	it.each([
		{ values: [1, -2, 0], isWhole: true },
		{ values: [1, 2.5], isWhole: false },
	])('answers $isWhole for $values', ({ values, isWhole }) => {
		expect(isWholeNumberList(values)).toBe(isWhole)
	})
})

describe('isListInRange', () => {
	it.each<{ values: number[]; dataType: TensorDataType; isInRange: boolean }>([
		{ values: [0, 255], dataType: 'uint8', isInRange: true },
		{ values: [0, 256], dataType: 'uint8', isInRange: false },
		{ values: [-1], dataType: 'uint8', isInRange: false },
		{ values: [-128, 127], dataType: 'int8', isInRange: true },
		{ values: [1e300], dataType: 'float64', isInRange: true },
		{ values: [1e300], dataType: 'float32', isInRange: false },
	])('answers $isInRange for $values as $dataType', ({ values, dataType, isInRange }) => {
		expect(isListInRange(values, dataType)).toBe(isInRange)
	})
})

describe('parseTensorData', () => {
	it.each<{ text: string; dataType: TensorDataType; values: number[] | undefined }>([
		{ text: '[1, 2]', dataType: 'uint8', values: [1, 2] },
		{ text: '[1.5, 2]', dataType: 'float32', values: [1.5, 2] },
		{ text: '[1e300]', dataType: 'float64', values: [1e300] },
		{ text: '[1.5]', dataType: 'int8', values: undefined },
		{ text: '[256]', dataType: 'uint8', values: undefined },
		{ text: '[1e300]', dataType: 'float32', values: undefined },
		{ text: 'abc', dataType: 'float32', values: undefined },
		{ text: '[]', dataType: 'float32', values: undefined },
	])('reads $text as $dataType values $values', ({ text, dataType, values }) => {
		expect(parseTensorData(text, dataType)).toEqual(values)
	})
})
