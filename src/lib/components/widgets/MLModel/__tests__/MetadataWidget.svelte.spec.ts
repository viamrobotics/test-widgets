import { fireEvent, render, screen, within } from '@testing-library/svelte'
import { queryRequest } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../MetadataWidget.svelte'
import { measureReadoutBaselines } from './fixtures/measure-readout-baselines'
import { stageMetadata, stageMetadataError } from './fixtures/metadata-state'

interface FileFixture {
	name: string
	description: string
	labelType: number
}

interface TensorFixture {
	name: string
	description: string
	dataType: string
	shape: number[]
	associatedFiles: FileFixture[]
}

interface MetadataFixture {
	name: string
	description: string
	type: string
	inputInfo: TensorFixture[]
	outputInfo: TensorFixture[]
}

function tensor(overrides: Partial<TensorFixture> = {}): TensorFixture {
	return {
		name: '',
		description: '',
		dataType: 'float32',
		shape: [],
		associatedFiles: [],
		...overrides,
	}
}

function stage(overrides: Partial<MetadataFixture> = {}) {
	stageMetadata({
		name: '',
		description: '',
		type: '',
		inputInfo: [],
		outputInfo: [],
		...overrides,
	})
}

function renderSubject() {
	render(Subject, { props: { partID: 'test-part', resourceName: 'test-ml-model' } })
}

function tensorFolder(title: string) {
	const folder = screen.getByRole('button', { name: title }).closest('[data-collapsible-root]')
	if (!(folder instanceof HTMLElement)) throw new Error(`There is no folder titled ${title}`)
	return within(folder)
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('ML model Metadata widget', () => {
	it('renders the model name, type, and description', async () => {
		stage({ name: 'resnet-50', type: 'tflite', description: 'Classifies' })

		renderSubject()

		expect(await screen.findByRole('group', { name: 'Name' })).toHaveTextContent('resnet-50')
		expect(screen.getByRole('group', { name: 'Type' })).toHaveTextContent('tflite')
		expect(screen.getByRole('group', { name: 'Description' })).toHaveTextContent('Classifies')
	})

	it('reads a missing model name, type, and description as a dash', async () => {
		stage()

		renderSubject()

		expect(await screen.findByRole('group', { name: 'Name' })).toHaveTextContent('-')
		expect(screen.getByRole('group', { name: 'Type' })).toHaveTextContent('-')
		expect(screen.getByRole('group', { name: 'Description' })).toHaveTextContent('-')
	})

	it('titles tensors by name, or by 1-based position when they have none', async () => {
		stage({
			inputInfo: [tensor({ name: 'image' }), tensor()],
			outputInfo: [tensor(), tensor({ name: 'scores' }), tensor()],
		})

		renderSubject()

		await screen.findByRole('heading', { name: 'Inputs' })
		expect(
			screen.getAllByRole('button', { expanded: true }).map((folder) => folder.textContent.trim())
		).toEqual(['image', 'Input 2', 'Output 1', 'scores', 'Output 3'])
	})

	it('labels the input and output groups as headings below the section heading', async () => {
		stage()

		renderSubject()

		expect(await screen.findByRole('heading', { name: 'Inputs', level: 4 })).toBeInTheDocument()
		expect(screen.getByRole('heading', { name: 'Outputs', level: 4 })).toBeInTheDocument()
	})

	it('draws one empty row for a group with no tensors', async () => {
		stage()

		renderSubject()

		expect(await screen.findByRole('group', { name: 'Input' })).toHaveTextContent('-')
		expect(screen.getByRole('group', { name: 'Output' })).toHaveTextContent('-')
	})

	it('draws a loading bar in a busy section above the groups while the first read is in flight', () => {
		renderSubject()

		expect(screen.getByRole('progressbar')).toHaveAccessibleName('Loading')
		expect(screen.getByRole('heading', { name: 'Inputs' }).closest('[aria-busy]')).toHaveAttribute(
			'aria-busy',
			'true'
		)

		expect(screen.getByRole('heading', { name: 'Inputs' })).toBeInTheDocument()
		expect(screen.getByRole('group', { name: 'Input' })).toHaveTextContent('-')
		expect(screen.getByRole('group', { name: 'Output' })).toHaveTextContent('-')
	})

	it('keeps both groups, each with an empty row, when the read failed', async () => {
		stageMetadataError(new Error('model metadata unavailable'))

		renderSubject()

		await screen.findByRole('button', { name: 'Metadata: 1 error, show details' })
		expect(screen.getByRole('heading', { name: 'Inputs' })).toBeInTheDocument()
		expect(screen.getByRole('heading', { name: 'Outputs' })).toBeInTheDocument()
		expect(screen.getByRole('group', { name: 'Input' })).toHaveTextContent('-')
		expect(screen.getByRole('group', { name: 'Output' })).toHaveTextContent('-')
	})

	it.each([
		{ shape: [1, 224, 224, 3], text: '1 × 224 × 224 × 3' },
		{ shape: [], text: '-' },
	])('formats the shape $shape as $text', async ({ shape, text }) => {
		stage({ inputInfo: [tensor({ name: 'image', shape })] })

		renderSubject()

		const shapeGroup = await screen.findByRole('group', { name: 'Shape' })
		expect(shapeGroup.textContent.trim()).toBe(text)
	})

	it('shows each tensor data type and description', async () => {
		stage({
			description: 'The model',
			inputInfo: [tensor({ name: 'image', dataType: 'uint8', description: 'RGB frame' })],
		})

		renderSubject()

		await screen.findByRole('heading', { name: 'Inputs' })
		const image = tensorFolder('image')
		expect(image.getByRole('group', { name: 'Data type' })).toHaveTextContent('uint8')
		expect(image.getByRole('group', { name: 'Description' })).toHaveTextContent('RGB frame')
	})

	it('reads a tensor with no data type or description as a dash', async () => {
		stage({ inputInfo: [tensor({ name: 'image', dataType: '', description: '' })] })

		renderSubject()

		await screen.findByRole('heading', { name: 'Inputs' })
		const image = tensorFolder('image')
		expect(image.getByRole('group', { name: 'Data type' })).toHaveTextContent('-')
		expect(image.getByRole('group', { name: 'Description' })).toHaveTextContent('-')
	})

	it('lists associated files with their name and label type', async () => {
		stage({
			outputInfo: [
				tensor({
					name: 'scores',
					associatedFiles: [
						{ name: 'labels.txt', description: '', labelType: 1 },
						{ name: 'axis.txt', description: '', labelType: 2 },
						{ name: 'other.txt', description: '', labelType: 0 },
					],
				}),
			],
		})

		renderSubject()

		const list = await screen.findByRole('list', { name: 'Associated files' })
		expect(
			within(list)
				.getAllByRole('listitem')
				.map((item) => item.textContent.replaceAll(/\s+/gu, ' ').trim())
		).toEqual(['labels.txt Tensor value', 'axis.txt Tensor axis', 'other.txt Unspecified'])
	})

	it('shows the description of an associated file that has one', async () => {
		stage({
			outputInfo: [
				tensor({
					name: 'scores',
					associatedFiles: [
						{ name: 'labels.txt', description: 'One class per line', labelType: 1 },
						{ name: 'axis.txt', description: '', labelType: 2 },
					],
				}),
			],
		})

		renderSubject()

		const [labels, axis] = await screen.findAllByRole('listitem')
		expect(labels?.textContent).toContain('One class per line')
		expect(labels?.childElementCount).toBe(2)
		expect(axis?.childElementCount).toBe(1)
	})

	it('draws an empty row for a tensor with no associated files', async () => {
		stage({ inputInfo: [tensor({ name: 'image' })] })

		renderSubject()

		expect(await screen.findByRole('group', { name: 'Associated files' })).toHaveTextContent('-')
		expect(screen.queryByRole('list', { name: 'Associated files' })).not.toBeInTheDocument()
	})

	it('reads once, with no polling', () => {
		renderSubject()

		expect(queryRequest('metadata').options).toEqual({ refetchInterval: false })
	})

	it("shows the query error in the section's error indicator", async () => {
		stageMetadataError(new Error('model metadata unavailable'))

		renderSubject()
		await fireEvent.click(
			await screen.findByRole('button', { name: 'Metadata: 1 error, show details' })
		)

		expect(screen.getByRole('heading', { name: 'Metadata' })).toBeInTheDocument()
		expect(screen.getByText(/model metadata unavailable/iu)).toBeInTheDocument()
	})
})

describe('ML model Metadata widget in a pane', () => {
	it.each([
		{ description: 'RGB', isWrapped: false },
		{ description: 'One RGB frame from the camera. '.repeat(3), isWrapped: true },
	])(
		'draws a wrapped readout label on the first baseline of its value, wrapped: $isWrapped',
		async ({ description, isWrapped }) => {
			stage({ description })

			await renderInPane(Subject)
			const readout = await screen.findByRole('group', { name: 'Description' })
			const { offset, lineCount } = measureReadoutBaselines(readout)

			expect(lineCount > 1).toBe(isWrapped)
			expect(offset).toBeLessThanOrEqual(1)
		}
	)

	it('keeps the root and the pane within the pane width', async () => {
		stage({
			name: 'a-very-long-model-name-without-any-breaks-at-all-to-wrap',
			description: 'x'.repeat(200),
			inputInfo: [
				tensor({
					name: 'tensor-with-a-very-long-name-that-should-truncate-or-wrap',
					description: 'y'.repeat(200),
					shape: [1, 224, 224, 3],
					associatedFiles: [{ name: `${'f'.repeat(120)}.txt`, description: '', labelType: 1 }],
				}),
			],
		})

		const { pane, root } = await renderInPane(Subject)
		await screen.findByText(/f{120}\.txt/u)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
