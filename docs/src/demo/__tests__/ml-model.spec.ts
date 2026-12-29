import type { FlatTensors } from '@viamrobotics/sdk'

import { Code, ConnectError } from '@connectrpc/connect'
import { MLModelClient } from '@viamrobotics/sdk'
import { afterEach, describe, expect, it } from 'vitest'

import {
	buildFlatTensors,
	type TensorInput,
} from '../../../../src/lib/components/widgets/MLModel/build-flat-tensors'
import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

const INPUT_NAME = 'measurements'
const SCORE_PRECISION_DIGITS = 4

const SETOSA_FLOWER = [5, 3.4, 1.5, 0.2]
const VIRGINICA_FLOWER = [6.6, 3, 5.6, 2]

// The setosa flower is 0, 5.5, and 7.9 cm from the three typical flowers, so the closeness values
// are 1, 1/6.5, and 1/8.9, which scale to these.
const SETOSA_SCORES = [1157 / 1465, 178 / 1465, 130 / 1465]

const SETOSA_INDEX = 0
const VIRGINICA_INDEX = 2

function measurementTensors(
	values: number[],
	{ name = INPUT_NAME, dataType = 'float32' }: Partial<Pick<TensorInput, 'name' | 'dataType'>> = {}
): FlatTensors {
	return buildFlatTensors([{ name, dataType, shape: [1n, BigInt(values.length)], values }])
}

describe('demo ML model', () => {
	let machine: DemoMachine | undefined

	afterEach(() => {
		machine?.dispose()
		machine = undefined
	})

	function demoModel() {
		machine = createDemoMachine()
		return new MLModelClient(machine.client, demoResourceName('ml-model'))
	}

	async function scoresFor(values: number[]): Promise<number[]> {
		const response = await demoModel().infer(measurementTensors(values))
		const tensor = response.outputTensors?.tensors['scores']?.tensor
		return tensor?.case === 'floatTensor' ? tensor.value.data : []
	}

	it('scores each class by its closeness to the measurements', async () => {
		const scores = await scoresFor(SETOSA_FLOWER)

		expect(scores).toHaveLength(SETOSA_SCORES.length)
		for (const [index, expected] of SETOSA_SCORES.entries()) {
			expect(scores[index]).toBeCloseTo(expected, SCORE_PRECISION_DIGITS)
		}
	})

	it('changes the winning class with the input', async () => {
		const setosa = await scoresFor(SETOSA_FLOWER)
		const virginica = await scoresFor(VIRGINICA_FLOWER)

		expect(setosa.indexOf(Math.max(...setosa))).toBe(SETOSA_INDEX)
		expect(virginica.indexOf(Math.max(...virginica))).toBe(VIRGINICA_INDEX)
	})

	it.each([
		{
			problem: 'a missing tensor',
			tensors: measurementTensors(SETOSA_FLOWER, { name: 'other' }),
			message: 'input tensor "measurements" is missing. It expects 4 float32 values',
		},
		{
			problem: 'a wrong length',
			tensors: measurementTensors([5, 3.4, 1.5]),
			message: 'input tensor "measurements" expects 4 values, but got 3',
		},
		{
			problem: 'a wrong data type',
			tensors: measurementTensors(SETOSA_FLOWER, { dataType: 'float64' }),
			message: 'input tensor "measurements" expects the data type float32',
		},
	])('rejects $problem', async ({ tensors, message }) => {
		const inferred = demoModel().infer(tensors)

		await expect(inferred).rejects.toBeInstanceOf(ConnectError)
		await expect(inferred).rejects.toMatchObject({
			code: Code.InvalidArgument,
			rawMessage: message,
		})
	})
})
