import { describe, expect, it } from 'vitest'

import type { TensorDataType } from '../tensor-data-type'

import { describeDataError } from '../describe-data-error'

interface Row {
	dataType: TensorDataType
	text: string
	shape: string
	message: string | undefined
}

const DATA_HINT = 'Enter Data as a JSON list of numbers, whole numbers for an integer type.'

describe('describeDataError', () => {
	it.each<Row>([
		{ dataType: 'float32', text: 'abc', shape: '1', message: DATA_HINT },
		{ dataType: 'float32', text: '[]', shape: '', message: DATA_HINT },
		{ dataType: 'float32', text: '[1, "a"]', shape: '2', message: DATA_HINT },
		{ dataType: 'float32', text: '5', shape: '', message: DATA_HINT },
		{ dataType: 'float32', text: '[1e999]', shape: '1', message: DATA_HINT },
		{ dataType: 'int8', text: '[1.5]', shape: '1', message: DATA_HINT },
		{ dataType: 'uint64', text: '[0.5]', shape: '1', message: DATA_HINT },
	])(
		'asks for a list of numbers for $dataType Data $text',
		({ dataType, text, shape, message }) => {
			expect(describeDataError(text, dataType, shape)).toBe(message)
		}
	)

	it.each<Row>([
		{
			dataType: 'int8',
			text: '[1, 2, 3, 300]',
			shape: '4',
			message: 'Every int8 value must be a whole number from -128 to 127.',
		},
		{
			dataType: 'uint8',
			text: '[1, 2, 3, 256]',
			shape: '4',
			message: 'Every uint8 value must be a whole number from 0 to 255.',
		},
		{
			dataType: 'uint8',
			text: '[1, 2, 3, -1]',
			shape: '4',
			message: 'Every uint8 value must be a whole number from 0 to 255.',
		},
		{
			dataType: 'int16',
			text: '[32768]',
			shape: '1',
			message: 'Every int16 value must be a whole number from -32768 to 32767.',
		},
		{
			dataType: 'uint32',
			text: '[4294967296]',
			shape: '1',
			message: 'Every uint32 value must be a whole number from 0 to 4294967295.',
		},
		{
			dataType: 'int64',
			text: '[9007199254740993, 1, 2, 3]',
			shape: '4',
			message:
				'Every int64 value must be a whole number from -9007199254740991 to 9007199254740991.',
		},
		{
			dataType: 'uint64',
			text: '[-1]',
			shape: '1',
			message: 'Every uint64 value must be a whole number from 0 to 9007199254740991.',
		},
		{
			dataType: 'float32',
			text: '[1, 4e38]',
			shape: '2',
			message:
				'Every float32 value must be a number from -3.4028234663852886e+38 to 3.4028234663852886e+38.',
		},
	])('names the range of $dataType for Data $text', ({ dataType, text, shape, message }) => {
		expect(describeDataError(text, dataType, shape)).toBe(message)
	})

	it.each<Row>([
		{
			dataType: 'float32',
			text: '[1, 2, 3]',
			shape: '2, 2',
			message: 'Data has 3 values, but the Shape holds 4.',
		},
		{
			dataType: 'float32',
			text: '[1, 2, 3]',
			shape: '',
			message: 'Data has 3 values, but the Shape holds 1.',
		},
		{
			dataType: 'float32',
			text: '[1, 2]',
			shape: '0',
			message: 'Data has 2 values, but the Shape holds 0.',
		},
	])('counts $text against the Shape "$shape"', ({ dataType, text, shape, message }) => {
		expect(describeDataError(text, dataType, shape)).toBe(message)
	})

	it.each<Row>([
		{ dataType: 'float32', text: '[1, 2, 3, 4]', shape: '2, 2', message: undefined },
		{ dataType: 'float32', text: '[2.5]', shape: '', message: undefined },
		{ dataType: 'float64', text: '[1, 4e38]', shape: '2', message: undefined },
		{ dataType: 'int8', text: '[-128, 127]', shape: '2', message: undefined },
		{ dataType: 'int64', text: '[-9007199254740991]', shape: '1', message: undefined },
		{ dataType: 'float32', text: '[1, 2]', shape: 'a', message: undefined },
	])(
		'finds nothing wrong with $dataType Data $text for the Shape "$shape"',
		({ dataType, text, shape, message }) => {
			expect(describeDataError(text, dataType, shape)).toBe(message)
		}
	)

	it('reports the range before the count', () => {
		expect(describeDataError('[1, 300]', 'uint8', '3')).toBe(
			'Every uint8 value must be a whole number from 0 to 255.'
		)
	})
})
