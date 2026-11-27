import '../../../../../app.css'

import type { FlatTensors } from '@viamrobotics/sdk'

import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../InferWidget.svelte'
import { stageMetadata, stageMetadataError } from './__fixtures__/metadata-state.svelte'

interface InputInfoFixture {
	name: string
	description: string
	dataType: string
	shape: number[]
	associatedFiles: never[]
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const INCOMPLETE_HINT = 'Enter a name and data for each tensor to execute.'
const SHAPE_HINT =
	'Enter Shape as whole numbers separated by commas, or leave it empty for a single value.'
const BUSY_REASON = 'Wait for the inference in flight to finish.'
const INVALID_DATA_HINT = 'Enter Data as a JSON list of numbers, whole numbers for an integer type.'
const DUPLICATE_NAME_MESSAGE = 'Give each input tensor a different name.'
const UINT8_RANGE_MESSAGE = 'Every uint8 value must be a whole number from 0 to 255.'
const TWELVE_VALUES = '[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]'

const inputInfo = (name: string, dataType: string, shape: number[]): InputInfoFixture => ({
	name,
	description: '',
	dataType,
	shape,
	associatedFiles: [],
})

const stageInputs = (...inputs: InputInfoFixture[]) => {
	stageMetadata({ inputInfo: inputs })
}

const stageImageInput = () => {
	stageInputs(inputInfo('image', 'uint8', [1, 2, 2, 3]))
}

const isFlatTensors = (value: unknown): value is FlatTensors =>
	typeof value === 'object' && value !== null && 'tensors' in value

const renderSubject = () =>
	render(Subject, { props: { partID: 'test-part', resourceName: 'test-ml-model' } })

const getExecute = () => screen.getByRole('button', { name: /execute/iu })

const getTextbox = (name: string) => screen.getByRole('textbox', { name })

const typeInto = async (name: string, text: string, index = 0) => {
	const fields = await screen.findAllByRole('textbox', { name })
	const field = fields[index]
	if (field === undefined) throw new Error(`There is no ${name} field at position ${index}`)
	await userEvent.click(field)
	await userEvent.paste(text)
}

const sentTensor = (name: string) => {
	const [tensors] = mutationCall('infer').args
	if (!isFlatTensors(tensors)) throw new Error('infer was not sent a set of tensors')
	const sent = tensors.tensors[name]
	if (sent === undefined) throw new Error(`No tensor named ${name} was sent`)
	const { case: tensorCase, value } = sent.tensor
	if (tensorCase === undefined) throw new Error(`The ${name} tensor has no typed case`)
	return { shape: sent.shape, tensorCase, data: value.data }
}

const sendScalar = async () => {
	await typeInto('Name', 'gain')
	await typeInto('Data', '[1]')
	await userEvent.click(getExecute())
}

describe('MLModelService Infer widget', () => {
	beforeEach(() => {
		stageInputs()
	})

	it('prefills the input tensor name, Shape and Data type from Metadata', async () => {
		stageImageInput()

		renderSubject()

		expect(await screen.findByText('image')).toBeInTheDocument()
		expect(getTextbox('Shape')).toHaveValue('1, 2, 2, 3')
		expect(screen.getByRole('combobox', { name: 'Data type' })).toHaveTextContent('uint8')
	})

	it('holds Execute until Data is entered', async () => {
		stageImageInput()

		renderSubject()

		await screen.findByText('image')
		expect(getExecute()).toBeDisabled()
		expect(getExecute()).not.toHaveAttribute('disabled')
		expect(getExecute()).not.toHaveAttribute('aria-busy')
		expect(getExecute()).toHaveAccessibleDescription(INCOMPLETE_HINT)
		expect(getTextbox('Data')).toHaveAccessibleDescription(INVALID_DATA_HINT)
	})

	it.each([
		{
			arrangement: 'a fresh widget',
			arrange: async () => {
				await tick()
			},
			invalidStates: [false, false, false],
		},
		{
			arrangement: 'an added tensor',
			arrange: async () => {
				await userEvent.click(screen.getByRole('button', { name: 'Add tensor' }))
			},
			invalidStates: [false, false, false, false, false, false],
		},
	])('draws $arrangement neutral with a hint on Execute', async ({ arrange, invalidStates }) => {
		renderSubject()
		await arrange()

		expect(
			screen.getAllByRole('textbox').map((field) => field.getAttribute('aria-invalid') === 'true')
		).toEqual(invalidStates)
		expect(getExecute()).toBeDisabled()
		expect(getExecute()).toHaveAccessibleDescription(INCOMPLETE_HINT)
		expect(screen.getByText(INCOMPLETE_HINT)).toBeVisible()
	})

	it('shows the Shape and Data formats from the start', () => {
		renderSubject()

		expect(screen.getByText(SHAPE_HINT)).toBeVisible()
		expect(getTextbox('Shape')).toHaveAccessibleDescription(SHAPE_HINT)
		expect(screen.getByText(INVALID_DATA_HINT)).toBeVisible()
		expect(getTextbox('Data')).toHaveAccessibleDescription(INVALID_DATA_HINT)
	})

	it('returns Data to neutral when a bad entry is cleared', async () => {
		stageImageInput()

		renderSubject()
		await typeInto('Data', '[1, "a"]')
		await userEvent.clear(getTextbox('Data'))

		expect(getTextbox('Data')).toBeValid()
		expect(getTextbox('Data')).toHaveAccessibleDescription(INVALID_DATA_HINT)
		expect(getExecute()).toHaveAccessibleDescription(INCOMPLETE_HINT)
	})

	it('sends the entered tensor to infer as a typed array', async () => {
		stageImageInput()

		renderSubject()
		await typeInto('Data', TWELVE_VALUES)
		await userEvent.click(getExecute())

		expect(mutationCalls()).toHaveLength(1)
		const image = sentTensor('image')
		expect(image.shape).toEqual([1n, 2n, 2n, 3n])
		expect(image.tensorCase).toBe('uint8Tensor')
		expect(image.data).toBeInstanceOf(Uint8Array)
		expect([...image.data]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
	})

	it('sends an empty Shape as the scalar shape with one value', async () => {
		renderSubject()
		await typeInto('Name', 'gain')
		await typeInto('Data', '[2.5]')

		expect(getExecute()).not.toBeDisabled()
		await userEvent.click(getExecute())

		const gain = sentTensor('gain')
		expect(gain.shape).toEqual([])
		expect(gain.tensorCase).toBe('floatTensor')
		expect([...gain.data]).toEqual([2.5])
	})

	it.each([
		{
			arrangement: 'a fresh widget',
			stage: () => undefined,
			fill: async () => {
				await typeInto('Name', 'gain')
			},
		},
		{
			arrangement: 'a scalar Metadata input',
			stage: () => {
				stageInputs(inputInfo('gain', 'float32', []))
			},
			fill: async () => {
				await screen.findByText('gain')
			},
		},
	])('does not hold Execute back for the blank Shape of $arrangement', async ({ stage, fill }) => {
		stage()

		renderSubject()
		await fill()
		await typeInto('Data', '[1]')

		expect(getTextbox('Shape')).toHaveValue('')
		expect(getExecute()).not.toBeDisabled()
	})

	it('sends the Data type picked in the select as its typed case', async () => {
		renderSubject()
		await typeInto('Name', 'gain')
		await userEvent.click(screen.getByRole('combobox', { name: 'Data type' }))
		await userEvent.click(await screen.findByRole('option', { name: 'int16' }))
		await typeInto('Data', '[-7]')
		await userEvent.click(getExecute())

		const gain = sentTensor('gain')
		expect(gain.tensorCase).toBe('int16Tensor')
		expect([...gain.data]).toEqual([-7])
	})

	it('reads an unknown Metadata data type as float32', async () => {
		stageInputs(inputInfo('gain', 'bfloat16', [1]))

		renderSubject()

		expect(await screen.findByRole('combobox', { name: 'Data type' })).toHaveTextContent('float32')
	})

	it('sends two tensors in one request', async () => {
		stageInputs(inputInfo('image', 'float32', [1]))

		renderSubject()
		await typeInto('Data', '[1]')
		await userEvent.click(screen.getByRole('button', { name: 'Add tensor' }))
		await typeInto('Name', 'mask')
		await typeInto('Data', '[2]', 1)
		await userEvent.click(getExecute())

		expect(mutationCalls()).toHaveLength(1)
		expect([...sentTensor('image').data]).toEqual([1])
		expect([...sentTensor('mask').data]).toEqual([2])
	})

	it('holds Execute when Add tensor makes a duplicate name', async () => {
		renderSubject()
		await typeInto('Name', 'gain')
		await userEvent.click(screen.getByRole('button', { name: 'Add tensor' }))
		await typeInto('Name', 'gain', 1)
		await typeInto('Data', '[1]', 0)
		await typeInto('Data', '[1]', 1)

		expect(getExecute()).toBeDisabled()
		expect(getExecute()).toHaveAccessibleDescription(DUPLICATE_NAME_MESSAGE)
	})

	it('holds Execute with the busy reason while an inference is in flight', async () => {
		renderSubject()
		await sendScalar()

		expect(getExecute()).toBeDisabled()
		expect(getExecute()).not.toHaveAttribute('disabled')
		expect(getExecute()).not.toHaveAttribute('aria-busy')
		expect(getExecute()).toHaveAccessibleDescription(BUSY_REASON)
		expect(screen.getByTestId('status-line').textContent.trim()).toBe('Inferring.')
		await userEvent.click(getExecute())
		expect(mutationCalls()).toHaveLength(1)
	})

	it("shows a Metadata error in the section's error indicator", async () => {
		stageMetadataError(new Error('metadata refused'))

		renderSubject()

		expect(
			await screen.findByRole('button', { name: 'Infer: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})

	it('disables Execute with its message for Data that is not a list of numbers', async () => {
		stageImageInput()

		renderSubject()
		await typeInto('Data', '[1, "a"]')

		expect(getExecute()).toBeDisabled()
		expect(getExecute()).not.toHaveAttribute('disabled')
		expect(getExecute()).not.toHaveAttribute('aria-busy')
		expect(getExecute()).toHaveAccessibleDescription(INVALID_DATA_HINT)
		expect(screen.getByText(INVALID_DATA_HINT)).toBeVisible()
		expect(getTextbox('Data')).toBeInvalid()
		expect(mutationCalls()).toHaveLength(0)
	})

	it('holds Execute with the range message for a value outside the Data type', async () => {
		stageInputs(inputInfo('image', 'uint8', [4]))

		renderSubject()
		await typeInto('Data', '[1, 2, 3, 256]')

		expect(getExecute()).toBeDisabled()
		expect(getExecute()).toHaveAccessibleDescription(UINT8_RANGE_MESSAGE)
		expect(getTextbox('Data')).toBeInvalid()
		expect(getTextbox('Data')).toHaveAccessibleDescription(UINT8_RANGE_MESSAGE)
	})

	it('says the inference failed', async () => {
		renderSubject()
		await sendScalar()

		await mutationCall('infer').reject(new Error('model crashed'))

		expect(screen.getByTestId('status-line').textContent.trim()).toBe('Infer failed')
	})

	it('adds a tensor with a Name field', async () => {
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Add tensor' }))

		expect(screen.getAllByRole('textbox', { name: 'Name' })).toHaveLength(2)
		expect(screen.getByText('Input 2')).toBeInTheDocument()
	})

	it('offers no Remove on a Metadata input', async () => {
		stageImageInput()

		renderSubject()

		await screen.findByText('image')
		expect(screen.queryByRole('button', { name: /remove/iu })).not.toBeInTheDocument()
	})

	it('removes an added tensor with Remove', async () => {
		stageImageInput()

		renderSubject()
		await userEvent.click(await screen.findByRole('button', { name: 'Add tensor' }))
		await userEvent.click(screen.getByRole('button', { name: 'Remove Input 2' }))

		expect(screen.queryByText('Input 2')).not.toBeInTheDocument()
		expect(screen.getByText('image')).toBeInTheDocument()
	})

	it('describes Execute by the Shape message before the Data message', async () => {
		renderSubject()
		await typeInto('Name', 'x')
		await typeInto('Shape', 'a')
		await typeInto('Data', '[1, "a"]')

		expect(getTextbox('Shape')).toBeInvalid()
		expect(getTextbox('Data')).toBeInvalid()
		expect(getExecute()).toHaveAccessibleDescription(SHAPE_HINT)
	})

	it('shows the Name field of two Metadata inputs that share a name', async () => {
		stageInputs(inputInfo('a', 'float32', [1]), inputInfo('a', 'float32', [1]))

		renderSubject()

		expect(await screen.findAllByRole('textbox', { name: 'Name' })).toHaveLength(2)
		expect(getExecute()).toHaveAccessibleDescription(DUPLICATE_NAME_MESSAGE)
	})

	it('keeps an edit to a tensor when Metadata refetches', async () => {
		stageImageInput()

		renderSubject()
		await typeInto('Data', '[1, 2, 3, 4]')
		stageInputs(inputInfo('other', 'float32', [7]))
		await tick()

		expect(screen.getByText('image')).toBeInTheDocument()
		expect(getTextbox('Shape')).toHaveValue('1, 2, 2, 3')
		expect(getTextbox('Data')).toHaveTextContent('[1, 2, 3, 4]')
	})

	it('replaces the seeded tensor when Metadata refetches before any edit', async () => {
		stageImageInput()

		renderSubject()
		await screen.findByText('image')
		stageInputs(inputInfo('other', 'float32', [7]))
		await tick()

		expect(screen.getByText('other')).toBeInTheDocument()
		expect(screen.queryByText('image')).not.toBeInTheDocument()
		expect(getTextbox('Shape')).toHaveValue('7')
	})

	it('shows an output tensor row with a Copy JSON button', async () => {
		renderSubject()
		await sendScalar()

		await mutationCall('infer').resolve({
			outputTensors: {
				tensors: {
					embedding: {
						shape: [1n, 3n],
						tensor: { case: 'floatTensor', value: { data: [1, 2, 3] } },
					},
				},
			},
		})

		expect(screen.getByText('embedding')).toBeInTheDocument()
		expect(
			within(screen.getByRole('group', { name: 'Data type' })).getByText('float32')
		).toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Copy JSON' })).toBeInTheDocument()
	})

	it('copies the output as JSON with a non-finite value written as text', async () => {
		const writeText = vi.spyOn(globalThis.navigator.clipboard, 'writeText').mockResolvedValue()
		renderSubject()
		await sendScalar()
		await mutationCall('infer').resolve({
			outputTensors: {
				tensors: {
					out: {
						shape: [2n],
						tensor: { case: 'floatTensor', value: { data: [Number.NaN, 1] } },
					},
				},
			},
		})

		await userEvent.click(screen.getByRole('button', { name: 'Copy JSON' }))

		expect(writeText).toHaveBeenCalledTimes(1)
		expect(JSON.parse(writeText.mock.calls[0]?.[0] ?? '')).toEqual({
			out: { dataType: 'float32', shape: [2], data: ['NaN', 1] },
		})
	})

	it('asks for a size where the model reports a dynamic -1 extent', async () => {
		stageInputs(inputInfo('image', 'uint8', [-1, 2, 2, 3]))

		renderSubject()

		expect(
			await screen.findByText(
				'The model takes any size where Shape reads -1. Replace each -1 with a size.'
			)
		).toBeVisible()
	})

	it("shows the mutation error in the section's error indicator", async () => {
		renderSubject()
		await sendScalar()

		await mutationCall('infer').reject(new Error('model refused'))

		expect(screen.getByRole('heading', { name: 'Infer' })).toBeInTheDocument()
		expect(
			screen.getByRole('button', { name: 'Infer: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})

describe('MLModelService Infer widget in a pane', () => {
	it('does not scroll horizontally with the widest metadata and output', async () => {
		const wideName = 'a-very-long-tensor-name-'.repeat(4)
		const wideValue = 1.234_567_890_123_456_7e300
		stageInputs(
			inputInfo(
				wideName,
				'float64',
				Array.from({ length: 12 }, () => 1)
			)
		)
		const { pane, root } = await renderInPane(Subject)
		await typeInto('Data', '[1]')
		await userEvent.click(getExecute())
		await mutationCall('infer').resolve({
			outputTensors: {
				tensors: {
					[wideName]: {
						shape: [1n, 2n, 3n, 4n, 5n, 6n, 7n, 8n, 9n, 10n, 11n, 12n],
						tensor: {
							case: 'doubleTensor',
							value: { data: Array.from({ length: 10 }, () => wideValue) },
						},
					},
				},
			},
		})
		await screen.findByRole('group', { name: 'First 8 values' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
