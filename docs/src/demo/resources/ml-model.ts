import type { PartialMessage } from '@bufbuild/protobuf'
import type { MLModelService } from '@viamrobotics/sdk/dist/gen/service/mlmodel/v1/mlmodel_connect'
import type {
	InferRequest,
	Metadata,
} from '@viamrobotics/sdk/dist/gen/service/mlmodel/v1/mlmodel_pb'

import { Code, ConnectError } from '@connectrpc/connect'

import { defineDemoResource } from '../demo-resource'

const INPUT_NAME = 'measurements'
const OUTPUT_NAME = 'scores'
const INPUT_DATA_TYPE = 'float32'

/**
 * The classes the model scores, in output order, each with the typical flower it stands for:
 * sepal length, sepal width, petal length, and petal width in centimeters.
 */
const CLASSES = [
	{ label: 'setosa', typical: [5, 3.4, 1.5, 0.2] },
	{ label: 'versicolor', typical: [6, 2.8, 4.3, 1.3] },
	{ label: 'virginica', typical: [6.6, 3, 5.6, 2] },
]

const MEASUREMENT_COUNT = 4

const METADATA: PartialMessage<Metadata> = {
	name: 'iris-classifier',
	type: 'classifier',
	description: 'Scores which iris species a flower is from four measurements.',
	inputInfo: [
		{
			name: INPUT_NAME,
			description: 'Sepal length, sepal width, petal length, petal width, in cm.',
			dataType: INPUT_DATA_TYPE,
			shape: [1, MEASUREMENT_COUNT],
		},
	],
	outputInfo: [
		{
			name: OUTPUT_NAME,
			description: `One score per class, summing to 1: ${CLASSES.map(({ label }) => label).join(', ')}.`,
			dataType: INPUT_DATA_TYPE,
			shape: [1, CLASSES.length],
		},
	],
}

function invalidInput(expectation: string): ConnectError {
	return new ConnectError(`input tensor "${INPUT_NAME}" ${expectation}`, Code.InvalidArgument)
}

/** The request's measurements, rejected unless they are `MEASUREMENT_COUNT` float32 values. */
function readMeasurements(request: InferRequest): number[] {
	const input = request.inputTensors?.tensors[INPUT_NAME]
	if (input === undefined) {
		throw invalidInput(`is missing. It expects ${MEASUREMENT_COUNT} ${INPUT_DATA_TYPE} values`)
	}
	if (input.tensor.case !== 'floatTensor') {
		throw invalidInput(`expects the data type ${INPUT_DATA_TYPE}`)
	}
	const { data } = input.tensor.value
	if (data.length !== MEASUREMENT_COUNT) {
		throw invalidInput(`expects ${MEASUREMENT_COUNT} values, but got ${data.length}`)
	}
	return data
}

// Each class scores 1 / (1 + summed absolute difference from its typical flower), scaled to sum to 1.
function scoreClasses(measurements: readonly number[]): number[] {
	const closeness = CLASSES.map(({ typical }) => {
		const distance = typical.reduce(
			(sum, value, index) => sum + Math.abs(value - (measurements[index] ?? 0)),
			0
		)
		return 1 / (1 + distance)
	})
	const total = closeness.reduce((sum, value) => sum + value, 0)
	return closeness.map((value) => value / total)
}

/** The demo ML model service, a small iris classifier that answers `metadata` and `infer`. */
export const demoResource = defineDemoResource<typeof MLModelService>({
	type: 'service',
	subtype: 'mlmodel',
	service: 'viam.service.mlmodel.v1.MLModelService',
	create: () => ({
		handlers: {
			metadata: () => ({ metadata: METADATA }),
			infer: (request) => ({
				outputTensors: {
					tensors: {
						[OUTPUT_NAME]: {
							shape: [1n, BigInt(CLASSES.length)],
							tensor: {
								case: 'floatTensor',
								value: { data: scoreClasses(readMeasurements(request)) },
							},
						},
					},
				},
			}),
		},
	}),
})
