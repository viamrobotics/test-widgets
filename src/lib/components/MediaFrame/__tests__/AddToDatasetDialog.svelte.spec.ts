import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import {
	frameOptionsButton,
	openFrameOptions,
} from '#lib/components/__tests__/fixtures/frame-options.js'
import { type ComponentProps, tick } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { page } from 'vitest/browser'

import type { MediaFrameAddToDataset, MediaFrameCapture } from '../media-frame-capture'

import Host from './fixtures/MediaFrameHost.svelte'
import { recordingReporter } from './fixtures/recording-reporter'

const originalSize = { width: window.innerWidth, height: window.innerHeight }

const pngCapture: MediaFrameCapture = {
	binaryData: new Uint8Array([137, 80, 78]),
	mimeType: 'image/png',
}

const pixelPng: MediaFrameCapture = {
	binaryData: Uint8Array.from(
		atob(
			'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg=='
		),
		(char) => char.charCodeAt(0)
	),
	mimeType: 'image/png',
}

const FRAME_LABEL = 'GetImages'

const captureSource = { partID: 'part-1', resourceName: 'camera-1', methodName: 'getImages' }

const WAIT_FOR_ADDING = 'Wait for the frame to finish adding.'

interface FocusRow {
	variant: 'input' | 'autofocus' | 'skip-disabled' | 'button-only'
	role: 'textbox' | 'button'
	name: string
}

function createAddToDataset(
	overrides: Partial<MediaFrameAddToDataset> = {}
): MediaFrameAddToDataset {
	return {
		...captureSource,
		captureFrame: async () => pngCapture,
		onconfirm: async () => {},
		...overrides,
	}
}

async function renderOpen(options: { props?: ComponentProps<typeof Host> }) {
	const rendered = render(Host, options)
	await openFrameOptions(FRAME_LABEL)
	return rendered
}

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
	await user.click(screen.getByRole('button', { name: 'Add to dataset' }))
	return screen.findByRole('dialog', { name: 'Add to dataset' })
}

function waitForPreview() {
	return screen.findByRole('img', { name: 'Preview of the capture from camera-1' })
}

async function waitForPreviewImage() {
	const preview = await waitForPreview()
	if (!(preview instanceof HTMLImageElement)) throw new Error('the preview is not an image')
	return preview
}

async function closeWithEscape(user: ReturnType<typeof userEvent.setup>, trigger: HTMLElement) {
	await user.keyboard('{Escape}')
	await vi.waitFor(() => {
		expect(getComputedStyle(trigger).pointerEvents).toBe('auto')
	})
}

function deferredCapture() {
	return Promise.withResolvers<MediaFrameCapture>()
}

async function rejectConfirm() {
	throw new Error('permission denied')
}

async function confirmRejected() {
	const user = userEvent.setup()
	await renderOpen({
		props: { addToDataset: createAddToDataset({ onconfirm: rejectConfirm }) },
	})

	const dialog = await openDialog(user)
	await waitForPreview()
	await user.click(screen.getByRole('button', { name: 'Add' }))
	await tick()
	return dialog
}

async function startAdding() {
	const user = userEvent.setup()
	const onconfirm = vi.fn(() => new Promise<void>(() => {}))
	await renderOpen({ props: { addToDataset: createAddToDataset({ onconfirm }) } })
	const trigger = screen.getByRole('button', { name: 'Add to dataset' })
	await openDialog(user)
	await waitForPreview()
	await user.click(screen.getByRole('button', { name: 'Add' }))
	return { user, trigger, onconfirm }
}

async function failCapture(): Promise<MediaFrameCapture> {
	throw new Error('GetImages timed out')
}

describe('AddToDatasetDialog without a form', () => {
	it('previews the captured frame', async () => {
		const user = userEvent.setup()
		await renderOpen({
			props: { addToDataset: createAddToDataset({ captureFrame: async () => pixelPng }) },
		})

		await openDialog(user)

		const preview = await waitForPreviewImage()
		await preview.decode()

		expect(preview.naturalWidth).toBe(1)
	})

	it('describes the dialog with the resource, method, and mime type', async () => {
		const user = userEvent.setup()
		await renderOpen({ props: { addToDataset: createAddToDataset() } })
		const dialog = await openDialog(user)
		await waitForPreview()

		expect(dialog).toHaveAccessibleDescription('camera-1 · getImages · image/png')
	})

	it('draws the preview image of a capture that is not an image', async () => {
		const user = userEvent.setup()
		const pointCloud: MediaFrameCapture = {
			binaryData: new Uint8Array([1, 2, 3, 4]),
			mimeType: 'pointcloud/pcd',
			preview: pixelPng,
		}

		await renderOpen({
			props: { addToDataset: createAddToDataset({ captureFrame: async () => pointCloud }) },
		})

		await openDialog(user)

		const preview = await waitForPreviewImage()
		await preview.decode()

		expect(preview.naturalWidth).toBe(1)
	})

	it('sends the captured bytes of a capture that is not an image', async () => {
		const user = userEvent.setup()
		const pointCloud: MediaFrameCapture = {
			binaryData: new Uint8Array([1, 2, 3, 4]),
			mimeType: 'pointcloud/pcd',
			preview: pixelPng,
		}

		const onconfirm = vi.fn<(capture: MediaFrameCapture) => Promise<void>>(async () => {})
		await renderOpen({
			props: {
				addToDataset: createAddToDataset({ captureFrame: async () => pointCloud, onconfirm }),
			},
		})

		await openDialog(user)
		await waitForPreview()

		await user.click(screen.getByRole('button', { name: 'Add' }))

		expect(onconfirm).toHaveBeenCalledWith(pointCloud, expect.anything())
	})

	it('focuses Cancel on open', async () => {
		const user = userEvent.setup()
		await renderOpen({ props: { addToDataset: createAddToDataset() } })

		await openDialog(user)
		await tick()

		expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
	})

	it('keeps focus on Cancel once the capture lands', async () => {
		const user = userEvent.setup()
		await renderOpen({ props: { addToDataset: createAddToDataset() } })
		await openDialog(user)
		await waitForPreview()

		await tick()

		expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
	})

	it('sends the capture to onconfirm', async () => {
		const user = userEvent.setup()
		const onconfirm = vi.fn<(capture: MediaFrameCapture) => Promise<void>>(async () => {})
		await renderOpen({ props: { addToDataset: createAddToDataset({ onconfirm }) } })
		await openDialog(user)
		await waitForPreview()

		await user.click(screen.getByRole('button', { name: 'Add' }))

		expect(onconfirm).toHaveBeenCalledWith(pngCapture, expect.anything())
	})

	it('tells onconfirm the part, the camera, and the method the capture came from', async () => {
		const user = userEvent.setup()
		const onconfirm = vi.fn<MediaFrameAddToDataset['onconfirm']>(async () => {})
		await renderOpen({ props: { addToDataset: createAddToDataset({ onconfirm }) } })
		await openDialog(user)
		await waitForPreview()

		await user.click(screen.getByRole('button', { name: 'Add' }))

		expect(onconfirm.mock.calls[0]?.[1]).toEqual({
			partID: 'part-1',
			resourceName: 'camera-1',
			methodName: 'getImages',
		})
	})

	it('closes on Add', async () => {
		const user = userEvent.setup()
		await renderOpen({ props: { addToDataset: createAddToDataset() } })
		const trigger = screen.getByRole('button', { name: 'Add to dataset' })
		await openDialog(user)
		await waitForPreview()

		await user.click(screen.getByRole('button', { name: 'Add' }))
		await tick()

		expect(trigger).toHaveAttribute('aria-expanded', 'false')
	})

	it('returns focus to the options button, since its own trigger is hidden, on close', async () => {
		const user = userEvent.setup()
		await renderOpen({ props: { addToDataset: createAddToDataset() } })
		await openDialog(user)
		await waitForPreview()

		await user.click(screen.getByRole('button', { name: 'Cancel' }))

		await vi.waitFor(() => expect(frameOptionsButton(FRAME_LABEL)).toHaveFocus())
	})

	it('revokes the preview URL on close', async () => {
		const user = userEvent.setup()
		const revoke = vi.spyOn(URL, 'revokeObjectURL')
		await renderOpen({ props: { addToDataset: createAddToDataset() } })
		await openDialog(user)
		const preview = await waitForPreview()
		const previewUrl = preview.getAttribute('src')

		await user.keyboard('{Escape}')
		await tick()

		expect(revoke).toHaveBeenCalledWith(previewUrl)
	})

	it.each([
		{
			closer: 'Cancel',
			close: (user: ReturnType<typeof userEvent.setup>) =>
				user.click(screen.getByRole('button', { name: 'Cancel' })),
		},
		{
			closer: 'Escape',
			close: (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}'),
		},
	])('closes on $closer without calling onconfirm', async ({ close }) => {
		const user = userEvent.setup()
		const onconfirm = vi.fn<(capture: MediaFrameCapture) => Promise<void>>(async () => {})
		await renderOpen({ props: { addToDataset: createAddToDataset({ onconfirm }) } })
		const trigger = screen.getByRole('button', { name: 'Add to dataset' })
		await openDialog(user)
		await waitForPreview()

		await close(user)
		await tick()

		expect(trigger).toHaveAttribute('aria-expanded', 'false')
		expect(onconfirm).not.toHaveBeenCalled()
	})

	it('takes a second capture when the dialog opens again', async () => {
		const user = userEvent.setup()
		const capture = vi.fn(async () => pngCapture)
		await renderOpen({ props: { addToDataset: createAddToDataset({ captureFrame: capture }) } })
		const trigger = screen.getByRole('button', { name: 'Add to dataset' })
		await openDialog(user)
		await waitForPreview()
		await closeWithEscape(user, trigger)

		await user.click(trigger)
		await tick()

		expect(capture).toHaveBeenCalledTimes(2)
	})

	it('drops a capture that settles after the dialog closed', async () => {
		const user = userEvent.setup()
		const first = deferredCapture()
		const second = deferredCapture()
		const capture = vi
			.fn<() => Promise<MediaFrameCapture>>()
			.mockReturnValueOnce(first.promise)
			.mockReturnValueOnce(second.promise)

		await renderOpen({ props: { addToDataset: createAddToDataset({ captureFrame: capture }) } })
		const trigger = screen.getByRole('button', { name: 'Add to dataset' })
		await openDialog(user)
		await closeWithEscape(user, trigger)
		await user.click(trigger)
		await tick()

		first.resolve(pngCapture)
		await tick()

		expect(screen.queryByRole('img')).not.toBeInTheDocument()
	})

	it('holds Add back until the frame capture lands', async () => {
		const user = userEvent.setup()
		const pending = deferredCapture()
		await renderOpen({
			props: { addToDataset: createAddToDataset({ captureFrame: () => pending.promise }) },
		})

		await openDialog(user)

		const add = screen.getByRole('button', { name: 'Add' })

		expect(add).toHaveAttribute('aria-disabled', 'true')
		expect(add).toHaveAccessibleDescription('Wait for the frame capture to finish.')
	})

	it('frees Add once the frame capture lands', async () => {
		const user = userEvent.setup()
		const pending = deferredCapture()
		await renderOpen({
			props: { addToDataset: createAddToDataset({ captureFrame: () => pending.promise }) },
		})

		await openDialog(user)

		pending.resolve(pngCapture)
		await waitForPreview()

		expect(screen.getByRole('button', { name: 'Add' })).not.toHaveAttribute('aria-disabled')
	})

	it('says Capturing frame while the capture is in flight', async () => {
		const user = userEvent.setup()
		const pending = deferredCapture()
		await renderOpen({
			props: { addToDataset: createAddToDataset({ captureFrame: () => pending.promise }) },
		})

		await openDialog(user)

		expect(screen.getByRole('status')).toHaveTextContent('Capturing frame')
	})

	it('says Capture ready once the capture lands', async () => {
		const user = userEvent.setup()
		await renderOpen({ props: { addToDataset: createAddToDataset() } })
		await openDialog(user)

		await waitForPreview()

		expect(screen.getByRole('status')).toHaveTextContent('Capture ready')
	})

	it('drops a press on the trigger while the frame has not started', async () => {
		const user = userEvent.setup()
		const capture = vi.fn(async () => pngCapture)
		await renderOpen({
			props: {
				running: false,
				addToDataset: createAddToDataset({ captureFrame: capture }),
				onstart: () => {},
			},
		})

		await user.click(screen.getByRole('button', { name: 'Add to dataset' }))

		expect(capture).not.toHaveBeenCalled()
		expect(screen.queryByRole('dialog', { name: 'Add to dataset' })).not.toBeInTheDocument()
	})
})

describe('AddToDatasetDialog with a form', () => {
	it('renders the form with the part, resource, method, and frame', async () => {
		const user = userEvent.setup()
		await renderOpen({ props: { addToDataset: createAddToDataset(), withForm: true } })

		await openDialog(user)

		expect(await screen.findByTestId('form-props')).toHaveTextContent(
			'part-1 camera-1 getImages image/png 3 bytes'
		)
	})

	it.each<FocusRow>([
		{ variant: 'input', role: 'textbox', name: 'Dataset' },
		{ variant: 'autofocus', role: 'textbox', name: 'Tags' },
		{ variant: 'skip-disabled', role: 'textbox', name: 'Dataset' },
		{ variant: 'button-only', role: 'button', name: 'Pick a dataset' },
	])('focuses $name first in the $variant form', async ({ variant, role, name }) => {
		const user = userEvent.setup()
		await renderOpen({
			props: { addToDataset: createAddToDataset(), withForm: true, formVariant: variant },
		})

		await openDialog(user)
		await waitForPreview()

		await tick()

		expect(screen.getByRole(role, { name })).toHaveFocus()
	})

	it('disables the form fields while the host is adding', async () => {
		const user = userEvent.setup()
		function onconfirm() {
			return new Promise<void>(() => {})
		}

		await renderOpen({ props: { addToDataset: createAddToDataset({ onconfirm }), withForm: true } })
		await openDialog(user)
		await waitForPreview()

		await user.click(screen.getByRole('button', { name: 'Add' }))

		expect(screen.getByRole('textbox', { name: 'Dataset' })).toBeDisabled()
	})
})

describe('AddToDatasetDialog in a short viewport', () => {
	afterEach(async () => {
		await page.viewport(originalSize.width, originalSize.height)
	})

	it('keeps the preview at its 16 / 9 size when the dialog is 360 px tall', async () => {
		const user = userEvent.setup()
		await page.viewport(originalSize.width, 360)
		await renderOpen({ props: { addToDataset: createAddToDataset(), withForm: true } })
		await openDialog(user)
		const preview = await waitForPreview()
		await document.fonts.ready

		const { width, height } = preview.getBoundingClientRect()

		expect(window.innerHeight).toBe(360)
		expect(height).toBeCloseTo((width * 9) / 16, 0)
	})
})

describe('AddToDatasetDialog confirm', () => {
	it('shows a danger banner and keeps the dialog open when the host rejects', async () => {
		const dialog = await confirmRejected()

		expect(screen.getByRole('alert')).toHaveTextContent(
			'Could not add to dataset permission denied'
		)

		expect(dialog).toBeVisible()
	})

	it('lets Add be pressed again after the host rejects', async () => {
		await confirmRejected()

		expect(screen.getByRole('button', { name: 'Add' })).not.toHaveAttribute('aria-disabled')
	})

	it('says Add to dataset failed after the host rejects', async () => {
		await confirmRejected()

		expect(screen.getByRole('status')).toHaveTextContent('Add to dataset failed')
	})

	it('holds Cancel back with its reason while the host is adding', async () => {
		await startAdding()

		const cancel = screen.getByRole('button', { name: 'Cancel' })

		expect(cancel).toHaveAttribute('aria-disabled', 'true')
		expect(cancel).toHaveAccessibleDescription(WAIT_FOR_ADDING)
	})

	it('holds Add back with its reason while the host is adding', async () => {
		await startAdding()

		const adding = screen.getByRole('button', { name: 'Adding' })

		expect(adding).toHaveAttribute('aria-disabled', 'true')
		expect(adding).toHaveAccessibleDescription(WAIT_FOR_ADDING)
		expect(adding).not.toHaveAttribute('aria-busy')
	})

	it('ignores Cancel while the host is adding', async () => {
		const { user, trigger } = await startAdding()

		await user.click(screen.getByRole('button', { name: 'Cancel' }))
		await tick()

		expect(trigger).toHaveAttribute('aria-expanded', 'true')
	})

	it('ignores Escape while the host is adding', async () => {
		const { user, trigger } = await startAdding()

		await user.keyboard('{Escape}')
		await tick()

		expect(trigger).toHaveAttribute('aria-expanded', 'true')
	})

	it('ignores a second press on Add while the host is adding', async () => {
		const { user, onconfirm } = await startAdding()

		await user.click(screen.getByRole('button', { name: 'Adding' }))

		expect(onconfirm).toHaveBeenCalledOnce()
	})
})

describe('AddToDatasetDialog capture', () => {
	it('reports a failed capture to the section', async () => {
		const user = userEvent.setup()
		const { reporter, messages } = recordingReporter()
		await renderOpen({
			props: { reporter, addToDataset: createAddToDataset({ captureFrame: failCapture }) },
		})

		await openDialog(user)
		await tick()

		expect(messages()).toContain('GetImages timed out')
	})

	it('holds Add back with the reason when the capture failed', async () => {
		const user = userEvent.setup()
		await renderOpen({ props: { addToDataset: createAddToDataset({ captureFrame: failCapture }) } })

		await openDialog(user)
		await tick()

		const add = screen.getByRole('button', { name: 'Add' })
		expect(screen.getByText('The frame could not be captured.')).toBeVisible()
		expect(add).toHaveAttribute('aria-disabled', 'true')
		expect(add).toHaveAccessibleDescription('The frame could not be captured.')
	})
})
