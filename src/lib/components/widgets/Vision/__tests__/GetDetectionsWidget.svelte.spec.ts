import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { Detection } from '@viamrobotics/sdk'
import { isWholeOnRowOf } from '#lib/components/__tests__/fixtures/is-whole-on-row-of.js'
import { executeButton } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetDetectionsWidget.svelte'
import {
	chooseFile,
	createImageFile,
	IMAGE_HEIGHT,
	IMAGE_WIDTH,
} from './fixtures/choose-image-file'

const props = { partID: 'test-part', resourceName: 'test-vision' }

const person = new Detection({
	xMin: 100n,
	yMin: 60n,
	xMax: 300n,
	yMax: 210n,
	confidence: 0.924,
	className: 'person',
})

async function chooseImage(container: HTMLElement) {
	const file = await createImageFile()
	await chooseFile(container, file)
	await waitFor(() => expect(executeButton()).toBeEnabled())
	return file
}

async function execute(container: HTMLElement) {
	await chooseImage(container)
	await userEvent.click(executeButton())
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('GetDetections widget', () => {
	it("sends the file's bytes, natural width and height, and mime type on Execute", async () => {
		const { container } = render(Subject, { props })
		const file = await chooseImage(container)

		await userEvent.click(executeButton())

		expect(mutationCalls()).toHaveLength(1)
		expect(mutationCall('getDetections').args).toEqual([
			new Uint8Array(await file.arrayBuffer()),
			IMAGE_WIDTH,
			IMAGE_HEIGHT,
			'image/png',
		])
	})

	it('holds Execute back while the detections are in flight, and drops a press', async () => {
		const { container } = render(Subject, { props })
		await execute(container)

		await userEvent.click(executeButton())

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(executeButton()).not.toHaveAttribute('aria-busy')
		expect(executeButton()).toHaveAccessibleDescription(
			'Wait for the detections in flight to finish.'
		)

		expect(mutationCalls()).toHaveLength(1)
	})

	it('draws a row for each detection in the response', async () => {
		const { container } = render(Subject, { props })
		await execute(container)

		await mutationCall('getDetections').resolve([person])

		expect(
			within(screen.getByRole('list', { name: 'Detections' })).getByRole('listitem')
		).toHaveTextContent('person 92.40 % (100, 60) to (300, 210)')
	})

	it('says Getting detections while a fetch is pending', async () => {
		const { container } = render(Subject, { props })

		await execute(container)

		expect(screen.getByTestId('status-line')).toHaveTextContent('Getting detections.')
		expect(screen.getByTestId('status-line')).not.toHaveClass('text-danger-dark')
	})

	it('says a failed fetch failed', async () => {
		const { container } = render(Subject, { props })
		await execute(container)

		await mutationCall('getDetections').reject(new Error('model failed to load'))

		expect(screen.getByTestId('status-line')).toHaveTextContent('Get detections failed')
		expect(screen.getByTestId('status-line')).toHaveClass('text-danger-dark')
	})

	it('reads - before Execute', () => {
		render(Subject, { props })

		expect(screen.getByRole('group', { name: 'Detections' })).toHaveTextContent('-')
	})

	it('draws no image before Execute', () => {
		render(Subject, { props })

		expect(screen.queryByRole('img')).not.toBeInTheDocument()
	})

	it("shows the GetDetections error in the section's error indicator", async () => {
		const { container } = render(Subject, { props })
		await execute(container)
		await mutationCall('getDetections').reject(new Error('model failed to load'))

		await fireEvent.click(
			screen.getByRole('button', { name: 'GetDetections: 1 error, show details' })
		)

		expect(screen.getByText(/model failed to load/iu)).toBeInTheDocument()
	})
})

describe('GetDetections widget in a 320 px pane', () => {
	it('scales a box from the natural image size to the displayed size', async () => {
		const { container } = await renderInPane(Subject, { resourceName: 'test-vision' })
		await execute(container)
		await mutationCall('getDetections').resolve([person])

		const image = screen.getByRole('img', { name: 'Chosen image scene.png' })
		if (!(image instanceof HTMLImageElement)) throw new Error('The chosen image is not an img')
		await image.decode()
		const shown = image.getBoundingClientRect()
		const box = screen.getByTestId('detection-box').getBoundingClientRect()
		const scale = shown.width / IMAGE_WIDTH

		expect(scale, 'the image must shrink, or an unscaled box would pass').toBeLessThan(1)
		expect(box.left - shown.left).toBeCloseTo(100 * scale, 0)
		expect(box.top - shown.top).toBeCloseTo(60 * scale, 0)
		expect(box.width).toBeCloseTo(200 * scale, 0)
		expect(box.height).toBeCloseTo(150 * scale, 0)
	})

	it('shows a failure whole on the row of its button', async () => {
		const { container } = await renderInPane(Subject)
		await execute(container)
		await mutationCall('getDetections').reject(new Error('no model'))
		await expect
			.poll(() => screen.getByTestId('status-line').textContent.trim())
			.toBe('Get detections failed')

		expect(isWholeOnRowOf(screen.getByTestId('status-line'), executeButton())).toBe(true)
	})
})
