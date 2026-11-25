import { render } from '@testing-library/svelte'
import { type ComponentProps, createRawSnippet } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { AddImageToDatasetForm, ImageData } from '../add-image-to-dataset'

import { useAddToDatasetAction } from '../add-image-to-dataset'
import Harness from './__fixtures__/AddImageToDatasetHarness.svelte'

const capture = { binaryData: new Uint8Array([1, 2, 3]), mimeType: 'image/jpeg' }

interface Rendered {
	getAction: ReturnType<typeof useAddToDatasetAction>
	addImageToDataset: (imageData: ImageData) => void
}

const CONFIRMED_AT = new Date('2026-11-19T12:30:45.123Z')

const renderHarness = (
	provide: boolean,
	handler?: ((imageData: ImageData) => void) | AddImageToDatasetForm,
	args?: ComponentProps<typeof Harness>['args']
) => {
	const rendered: Partial<Rendered> = {}
	render(Harness, {
		provide,
		handler,
		args,
		onAction: (getAction) => {
			rendered.getAction = getAction
		},
		onLegacy: (addImageToDataset) => {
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

	describe('with a legacy onAddImage', () => {
		afterEach(() => {
			vi.useRealTimers()
		})

		it('draws no form and names the camera as the resource', () => {
			const { getAction } = renderHarness(true, vi.fn<(imageData: ImageData) => void>())

			const action = getAction()

			expect(action?.form).toBeUndefined()
			expect(action?.resourceName).toBe('cam-1')
		})

		it('sends the capture with the camera name to onAddImage', async () => {
			vi.setSystemTime(CONFIRMED_AT)
			const onAddImage = vi.fn<(imageData: ImageData) => void>()
			const { getAction } = renderHarness(true, onAddImage)

			await getAction()?.onConfirm(capture)

			expect(onAddImage).toHaveBeenCalledWith({
				binaryData: capture.binaryData,
				mimeType: 'image/jpeg',
				partID: 'part-1',
				componentType: 'camera',
				componentName: 'cam-1',
				methodName: 'GetImages',
				dataRequestTimes: [CONFIRMED_AT, CONFIRMED_AT],
			})
		})

		it('rejects when onAddImage throws', async () => {
			const onAddImage = vi.fn<(imageData: ImageData) => void>(() => {
				throw new Error('host failed')
			})
			const { getAction } = renderHarness(true, onAddImage)

			await expect(getAction()?.onConfirm(capture)).rejects.toThrow('host failed')
		})

		it('reads the camera again on every call', async () => {
			const onAddImage = vi.fn<(imageData: ImageData) => void>()
			let cameraName = 'cam-1'
			const { getAction } = renderHarness(true, onAddImage, () => ({
				partID: 'part-1',
				cameraName,
				methodName: 'GetImages',
			}))
			const first = getAction()
			cameraName = 'cam-2'

			const second = getAction()
			await second?.onConfirm(capture)

			expect(first?.resourceName).toBe('cam-1')
			expect(second?.resourceName).toBe('cam-2')
			expect(onAddImage.mock.calls[0]?.[0].componentName).toBe('cam-2')
		})
	})

	it('returns the host form and onConfirm unchanged on the form path', () => {
		const form = createRawSnippet(() => ({ render: () => '<div></div>' }))
		const onConfirm = vi.fn<AddImageToDatasetForm['onConfirm']>()
		const { getAction } = renderHarness(true, { form, onConfirm })

		const action = getAction()

		expect(action?.form).toBe(form)
		expect(action?.onConfirm).toBe(onConfirm)
		expect(action?.resourceName).toBe('cam-1')
		expect(action?.methodName).toBe('GetImages')
	})
})

describe('useAddImageToDataset', () => {
	const imageData: ImageData = {
		binaryData: capture.binaryData,
		partID: 'part-1',
		componentType: 'camera',
		componentName: 'cam-1',
		methodName: 'GetImages',
		mimeType: 'image/jpeg',
		dataRequestTimes: [new Date(0), new Date(0)],
	}

	it('passes the image data to a legacy onAddImage', () => {
		const onAddImage = vi.fn<(imageData: ImageData) => void>()
		const { addImageToDataset } = renderHarness(true, onAddImage)

		addImageToDataset(imageData)

		expect(onAddImage.mock.calls).toEqual([[imageData]])
	})

	it('does nothing for the form object', () => {
		const form = createRawSnippet(() => ({ render: () => '<div></div>' }))
		const onConfirm = vi.fn<AddImageToDatasetForm['onConfirm']>()
		const { addImageToDataset } = renderHarness(true, { form, onConfirm })

		addImageToDataset(imageData)

		expect(onConfirm.mock.calls).toEqual([])
	})
})
