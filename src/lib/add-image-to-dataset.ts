import type {
	DatasetCaptureSource,
	DatasetFormProps,
	MediaFrameAddToDataset,
	MediaFrameCapture,
} from '#lib/components/MediaFrame/media-frame-capture.js'

import { getContext, setContext, type Snippet } from 'svelte'

const key = Symbol('add-image-to-dataset-context')

export interface ImageData {
	binaryData: Uint8Array
	partID: string
	componentType: 'camera'
	componentName: string
	methodName: string
	mimeType: string
	dataRequestTimes: [from: Date, to: Date]
}

/**
 * The host app's own Add to dataset form and the save it performs.
 * `onconfirm` resolves to close the dialog and rejects to keep it open with the error shown.
 * One handler serves every camera below it, so the form's props and `onconfirm`'s `source` name
 * the camera and its part.
 */
export interface AddImageToDatasetForm {
	form: Snippet<[DatasetFormProps]>
	onconfirm: (capture: MediaFrameCapture, source: DatasetCaptureSource) => Promise<void>
}

type AddImageToDatasetHandler = ((imageData: ImageData) => void) | AddImageToDatasetForm

interface AddImageToDatasetContext {
	handler: AddImageToDatasetHandler | undefined
	addImageToDataset: (imageData: ImageData) => void
}

interface AddToDatasetActionArgs {
	partID: string
	cameraName: string
	methodName: string
}

/**
 * Provides Add to dataset to the widgets below the calling component.
 * A function is the legacy `onaddimage` and receives a complete `ImageData`.
 * A `{ form, onconfirm }` object shows the host's form in the dialog, and
 * `addImageToDataset` does nothing for it.
 */
export function createAddImageToDatasetContext(handler?: AddImageToDatasetHandler) {
	function addImageToDataset(imageData: ImageData) {
		if (typeof handler === 'function') {
			handler(imageData)
		}
	}

	const context: AddImageToDatasetContext = {
		handler,
		addImageToDataset,
	}

	setContext<AddImageToDatasetContext>(key, context)

	return context
}

/**
 * Noop fallback is created because the context is provided in userland outside the SDK.
 */
export function useAddImageToDataset(): AddImageToDatasetContext {
	return getContext<AddImageToDatasetContext | undefined>(key) ?? createAddImageToDatasetContext()
}

/**
 * Reads the dataset context for a frame's Add to dataset action. The host supplies `captureFrame`.
 * The getter returns `undefined` when the app provided no context, or a context with no handler,
 * which hides the action. It does not create a noop context.
 * With a legacy `onaddimage`, confirming builds an `ImageData` and calls it, and `form` is `undefined`.
 */
export function useAddToDatasetAction(
	getArgs: () => AddToDatasetActionArgs
): () => Omit<MediaFrameAddToDataset, 'captureFrame'> | undefined {
	const context = getContext<AddImageToDatasetContext | undefined>(key)

	return () => {
		const handler = context?.handler
		if (context === undefined || handler === undefined) {
			return undefined
		}

		const { partID, cameraName, methodName } = getArgs()

		if (typeof handler !== 'function') {
			return {
				form: handler.form,
				onconfirm: handler.onconfirm,
				partID,
				resourceName: cameraName,
				methodName,
			}
		}

		return {
			form: undefined,
			partID,
			resourceName: cameraName,
			methodName,
			onconfirm: async ({ binaryData, mimeType }) => {
				const confirmedAt = new Date()
				context.addImageToDataset({
					binaryData,
					mimeType,
					partID,
					componentType: 'camera',
					componentName: cameraName,
					methodName,
					dataRequestTimes: [confirmedAt, confirmedAt],
				})
			},
		}
	}
}
