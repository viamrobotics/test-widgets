import { render } from '@testing-library/svelte'
import { type ComponentProps, createRawSnippet } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { AddImageToDatasetForm, ImageData } from '../add-image-to-dataset'

import { useAddToDatasetAction } from '../add-image-to-dataset'
import Harness from './fixtures/AddImageToDatasetHarness.svelte'

const capture = { binaryData: new Uint8Array([1, 2, 3]), mimeType: 'image/jpeg' }

const source = { partID: 'part-1', resourceName: 'cam-1', methodName: 'GetImages' }

const confirmedAt = new Date('2026-11-19T12:30:45.123Z')

const imageData: ImageData = {
	binaryData: capture.binaryData,
	partID: 'part-1',
	componentType: 'camera',
	componentName: 'cam-1',
	methodName: 'GetImages',
	mimeType: 'image/jpeg',
	dataRequestTimes: [new Date(0), new Date(0)],
}

interface Rendered {
	getAction: ReturnType<typeof useAddToDatasetAction>
	addImageToDataset: (imageData: ImageData) => void
}

function renderHarness(
	provide: boolean,
	handler?: ((imageData: ImageData) => void) | AddImageToDatasetForm,
	args?: ComponentProps<typeof Harness>['args']
) {
	const rendered: Partial<Rendered> = {}
	render(Harness, {
		provide,
		handler,
		args,
		onaction: (getAction) => {
			rendered.getAction = getAction
		},
		onlegacy: (addImageToDataset) => {
			rendered.addImageToDataset = addImageToDataset
		},
	})

	const { getAction, addImageToDataset } = rendered
	if (!getAction || !addImageToDataset) {
		throw new Error('harness did not report')
	}

	return { getAction, addImageToDataset }
}

describe('useAddToDatasetAction', () => {
	it('returns undefined when the app provided no context', () => {
		const { getAction } = renderHarness(false)

		expect(getAction()).toBeUndefined()
	})

	it('returns undefined when the context was made without a handler', () => {
		const { getAction } = renderHarness(true)

		expect(getAction()).toBeUndefined()
	})

	describe('with a legacy onaddimage', () => {
		afterEach(() => {
			vi.useRealTimers()
		})

		it('draws no form and names the camera as the resource', () => {
			const { getAction } = renderHarness(true, vi.fn<(imageData: ImageData) => void>())

			const action = getAction()

			expect(action?.form).toBeUndefined()
			expect(action?.resourceName).toBe('cam-1')
		})

		it('sends the capture with the camera name to onaddimage', async () => {
			vi.setSystemTime(confirmedAt)
			const onaddimage = vi.fn<(imageData: ImageData) => void>()
			const { getAction } = renderHarness(true, onaddimage)

			await getAction()?.onconfirm(capture, source)

			expect(onaddimage).toHaveBeenCalledWith({
				binaryData: capture.binaryData,
				mimeType: 'image/jpeg',
				partID: 'part-1',
				componentType: 'camera',
				componentName: 'cam-1',
				methodName: 'GetImages',
				dataRequestTimes: [confirmedAt, confirmedAt],
			})
		})

		it('rejects when onaddimage throws', async () => {
			const onaddimage = vi.fn<(imageData: ImageData) => void>(() => {
				throw new Error('host failed')
			})

			const { getAction } = renderHarness(true, onaddimage)

			await expect(getAction()?.onconfirm(capture, source)).rejects.toThrow('host failed')
		})

		it('reads the camera again on every call', async () => {
			const onaddimage = vi.fn<(imageData: ImageData) => void>()
			let cameraName = 'cam-1'
			const { getAction } = renderHarness(true, onaddimage, () => ({
				partID: 'part-1',
				cameraName,
				methodName: 'GetImages',
			}))

			const first = getAction()
			cameraName = 'cam-2'

			const second = getAction()
			await second?.onconfirm(capture, source)

			expect(first?.resourceName).toBe('cam-1')
			expect(second?.resourceName).toBe('cam-2')
			expect(onaddimage.mock.calls[0]?.[0].componentName).toBe('cam-2')
		})
	})

	it('returns the host form and onconfirm unchanged on the form path', () => {
		const form = createRawSnippet(() => ({ render: () => '<div></div>' }))
		const onconfirm = vi.fn<AddImageToDatasetForm['onconfirm']>()
		const { getAction } = renderHarness(true, { form, onconfirm })

		const action = getAction()

		expect(action?.form).toBe(form)
		expect(action?.onconfirm).toBe(onconfirm)
		expect(action?.resourceName).toBe('cam-1')
		expect(action?.methodName).toBe('GetImages')
	})

	it('names the part of the camera on the form path', () => {
		const form = createRawSnippet(() => ({ render: () => '<div></div>' }))
		const onconfirm = vi.fn<AddImageToDatasetForm['onconfirm']>()
		const { getAction } = renderHarness(true, { form, onconfirm })

		expect(getAction()?.partID).toBe('part-1')
	})

	it('names the part of the camera on the legacy path', () => {
		const { getAction } = renderHarness(true, vi.fn<(imageData: ImageData) => void>())

		expect(getAction()?.partID).toBe('part-1')
	})
})

describe('useAddImageToDataset', () => {
	it('passes the image data to a legacy onaddimage', () => {
		const onaddimage = vi.fn<(imageData: ImageData) => void>()
		const { addImageToDataset } = renderHarness(true, onaddimage)

		addImageToDataset(imageData)

		expect(onaddimage.mock.calls).toEqual([[imageData]])
	})

	it('does nothing for the form object', () => {
		const form = createRawSnippet(() => ({ render: () => '<div></div>' }))
		const onconfirm = vi.fn<AddImageToDatasetForm['onconfirm']>()
		const { addImageToDataset } = renderHarness(true, { form, onconfirm })

		addImageToDataset(imageData)

		expect(onconfirm.mock.calls).toEqual([])
	})
})
