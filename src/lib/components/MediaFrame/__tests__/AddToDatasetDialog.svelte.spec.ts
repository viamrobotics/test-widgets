import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { tick } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { page } from 'vitest/browser'

import type { SectionErrorReporter } from '../../Section/section-error-reporter'
import type { MediaFrameAddToDataset, MediaFrameCapture } from '../media-frame-capture'

import Host from './__fixtures__/MediaFrameHost.svelte'

const PNG_CAPTURE: MediaFrameCapture = {
	binaryData: new Uint8Array([137, 80, 78]),
	mimeType: 'image/png',
}

const PIXEL_PNG: MediaFrameCapture = {
	binaryData: Uint8Array.from(
		atob(
			'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg=='
		),
		(char) => char.charCodeAt(0)
	),
	mimeType: 'image/png',
}

const createAddToDataset = (
	overrides: Partial<MediaFrameAddToDataset> = {}
): MediaFrameAddToDataset => ({
	capture: async () => PNG_CAPTURE,
	onConfirm: async () => {},
	resourceName: 'camera-1',
	methodName: 'getImages',
	...overrides,
})

const openDialog = async (user: ReturnType<typeof userEvent.setup>) => {
	await user.click(screen.getByRole('button', { name: 'Add to dataset' }))
	return screen.findByRole('dialog', { name: 'Add to dataset' })
}

const waitForPreview = () =>
	screen.findByRole('img', { name: 'Preview of the capture from camera-1' })

const waitForPreviewImage = async () => {
	const preview = await waitForPreview()
	if (!(preview instanceof HTMLImageElement)) throw new Error('the preview is not an image')
	return preview
}

const closeWithEscape = async (user: ReturnType<typeof userEvent.setup>, trigger: HTMLElement) => {
	await user.keyboard('{Escape}')
	await vi.waitFor(() => {
		expect(getComputedStyle(trigger).pointerEvents).toBe('auto')
	})
}

const recordingReporter = () => {
	const reported: (() => Error | null)[] = []
	const reporter: SectionErrorReporter = {
		report: (getError) => {
			reported.push(getError)
			return () => {}
		},
	}
	return { reporter, messages: () => reported.map((getError) => getError()?.message) }
}

const deferredCapture = () => Promise.withResolvers<MediaFrameCapture>()

interface FocusRow {
	variant: 'input' | 'autofocus' | 'skip-disabled' | 'button-only'
	role: 'textbox' | 'button'
	name: string
}

const WAIT_FOR_ADDING = 'Wait for the frame to finish adding.'

describe('AddToDatasetDialog without a form', () => {
	it('previews the captured frame', async () => {
		const user = userEvent.setup()
		render(Host, {
			props: { addToDataset: createAddToDataset({ capture: async () => PIXEL_PNG }) },
		})
		await openDialog(user)

		const preview = await waitForPreviewImage()
		await preview.decode()

		expect(preview.naturalWidth).toBe(1)
	})

	it('describes the dialog with the resource, method, and mime type', async () => {
		const user = userEvent.setup()
		render(Host, { props: { addToDataset: createAddToDataset() } })
		const dialog = await openDialog(user)
		await waitForPreview()

		expect(dialog).toHaveAccessibleDescription('camera-1 · getImages · image/png')
	})

	it('draws the preview image of a capture that is not an image', async () => {
		const user = userEvent.setup()
		const pointCloud: MediaFrameCapture = {
			binaryData: new Uint8Array([1, 2, 3, 4]),
			mimeType: 'pointcloud/pcd',
			preview: PIXEL_PNG,
		}
		render(Host, {
			props: { addToDataset: createAddToDataset({ capture: async () => pointCloud }) },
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
			preview: PIXEL_PNG,
		}
		const onConfirm = vi.fn<(capture: MediaFrameCapture) => Promise<void>>(async () => {})
		render(Host, {
			props: { addToDataset: createAddToDataset({ capture: async () => pointCloud, onConfirm }) },
		})
		await openDialog(user)
		await waitForPreview()

		await user.click(screen.getByRole('button', { name: 'Add' }))

		expect(onConfirm).toHaveBeenCalledWith(pointCloud)
	})

	it('focuses Cancel on open', async () => {
		const user = userEvent.setup()
		render(Host, { props: { addToDataset: createAddToDataset() } })

		await openDialog(user)
		await tick()

		expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
	})

	it('keeps focus on Cancel once the capture lands', async () => {
		const user = userEvent.setup()
		render(Host, { props: { addToDataset: createAddToDataset() } })
		await openDialog(user)
		await waitForPreview()

		await tick()

		expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
	})

	it('sends the capture to onConfirm', async () => {
		const user = userEvent.setup()
		const onConfirm = vi.fn<(capture: MediaFrameCapture) => Promise<void>>(async () => {})
		render(Host, { props: { addToDataset: createAddToDataset({ onConfirm }) } })
		await openDialog(user)
		await waitForPreview()

		await user.click(screen.getByRole('button', { name: 'Add' }))

		expect(onConfirm).toHaveBeenCalledWith(PNG_CAPTURE)
	})

	it('closes on Add', async () => {
		const user = userEvent.setup()
		render(Host, { props: { addToDataset: createAddToDataset() } })
		const trigger = screen.getByRole('button', { name: 'Add to dataset' })
		await openDialog(user)
		await waitForPreview()

		await user.click(screen.getByRole('button', { name: 'Add' }))
		await tick()

		expect(trigger).toHaveAttribute('aria-expanded', 'false')
	})

	it('returns focus to the Add to dataset button on close', async () => {
		const user = userEvent.setup()
		render(Host, { props: { addToDataset: createAddToDataset() } })
		const trigger = screen.getByRole('button', { name: 'Add to dataset' })
		await openDialog(user)
		await waitForPreview()

		await user.click(screen.getByRole('button', { name: 'Cancel' }))

		await vi.waitFor(() => expect(trigger).toHaveFocus())
	})

	it('revokes the preview URL on close', async () => {
		const user = userEvent.setup()
		const revoke = vi.spyOn(URL, 'revokeObjectURL')
		render(Host, { props: { addToDataset: createAddToDataset() } })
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
	])('closes on $closer without calling onConfirm', async ({ close }) => {
		const user = userEvent.setup()
		const onConfirm = vi.fn<(capture: MediaFrameCapture) => Promise<void>>(async () => {})
		render(Host, { props: { addToDataset: createAddToDataset({ onConfirm }) } })
		const trigger = screen.getByRole('button', { name: 'Add to dataset' })
		await openDialog(user)
		await waitForPreview()

		await close(user)
		await tick()

		expect(trigger).toHaveAttribute('aria-expanded', 'false')
		expect(onConfirm).not.toHaveBeenCalled()
	})

	it('takes a second capture when the dialog opens again', async () => {
		const user = userEvent.setup()
		const capture = vi.fn(async () => PNG_CAPTURE)
		render(Host, { props: { addToDataset: createAddToDataset({ capture }) } })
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
		render(Host, { props: { addToDataset: createAddToDataset({ capture }) } })
		const trigger = screen.getByRole('button', { name: 'Add to dataset' })
		await openDialog(user)
		await closeWithEscape(user, trigger)
		await user.click(trigger)
		await tick()

		first.resolve(PNG_CAPTURE)
		await tick()

		expect(screen.queryByRole('img')).not.toBeInTheDocument()
	})

	it('holds Add back until the frame capture lands', async () => {
		const user = userEvent.setup()
		const pending = deferredCapture()
		render(Host, {
			props: { addToDataset: createAddToDataset({ capture: () => pending.promise }) },
		})
		await openDialog(user)

		const add = screen.getByRole('button', { name: 'Add' })

		expect(add).toHaveAttribute('aria-disabled', 'true')
		expect(add).toHaveAccessibleDescription('Wait for the frame capture to finish.')
	})

	it('frees Add once the frame capture lands', async () => {
		const user = userEvent.setup()
		const pending = deferredCapture()
		render(Host, {
			props: { addToDataset: createAddToDataset({ capture: () => pending.promise }) },
		})
		await openDialog(user)

		pending.resolve(PNG_CAPTURE)
		await waitForPreview()

		expect(screen.getByRole('button', { name: 'Add' })).not.toHaveAttribute('aria-disabled')
	})

	it('says Capturing frame while the capture is in flight', async () => {
		const user = userEvent.setup()
		const pending = deferredCapture()
		render(Host, {
			props: { addToDataset: createAddToDataset({ capture: () => pending.promise }) },
		})

		await openDialog(user)

		expect(screen.getByRole('status')).toHaveTextContent('Capturing frame')
	})

	it('says Capture ready once the capture lands', async () => {
		const user = userEvent.setup()
		render(Host, { props: { addToDataset: createAddToDataset() } })
		await openDialog(user)

		await waitForPreview()

		expect(screen.getByRole('status')).toHaveTextContent('Capture ready')
	})

	it('drops a press on the trigger while the frame has not started', async () => {
		const user = userEvent.setup()
		const capture = vi.fn(async () => PNG_CAPTURE)
		render(Host, {
			props: {
				running: false,
				onStart: () => {},
				addToDataset: createAddToDataset({ capture }),
			},
		})

		await user.click(screen.getByRole('button', { name: 'Add to dataset' }))

		expect(capture).not.toHaveBeenCalled()
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
	})
})

describe('AddToDatasetDialog with a form', () => {
	it('renders the form with the frame, resource, and method', async () => {
		const user = userEvent.setup()
		render(Host, { props: { addToDataset: createAddToDataset(), withForm: true } })

		await openDialog(user)

		expect(await screen.findByTestId('form-props')).toHaveTextContent(
			'camera-1 getImages image/png 3 bytes'
		)
	})

	it.each<FocusRow>([
		{ variant: 'input', role: 'textbox', name: 'Dataset' },
		{ variant: 'autofocus', role: 'textbox', name: 'Tags' },
		{ variant: 'skip-disabled', role: 'textbox', name: 'Dataset' },
		{ variant: 'button-only', role: 'button', name: 'Pick a dataset' },
	])('focuses $name first in the $variant form', async ({ variant, role, name }) => {
		const user = userEvent.setup()
		render(Host, {
			props: { addToDataset: createAddToDataset(), withForm: true, formVariant: variant },
		})
		await openDialog(user)
		await waitForPreview()

		await tick()

		expect(screen.getByRole(role, { name })).toHaveFocus()
	})

	it('disables the form fields while the host is adding', async () => {
		const user = userEvent.setup()
		const onConfirm = () => new Promise<void>(() => {})
		render(Host, { props: { addToDataset: createAddToDataset({ onConfirm }), withForm: true } })
		await openDialog(user)
		await waitForPreview()

		await user.click(screen.getByRole('button', { name: 'Add' }))

		expect(screen.getByRole('textbox', { name: 'Dataset' })).toBeDisabled()
	})
})

describe('AddToDatasetDialog in a short viewport', () => {
	const originalSize = { width: window.innerWidth, height: window.innerHeight }

	afterEach(async () => {
		await page.viewport(originalSize.width, originalSize.height)
	})

	it('keeps the preview at its 16 / 9 size when the dialog is 360 px tall', async () => {
		const user = userEvent.setup()
		await page.viewport(originalSize.width, 360)
		render(Host, { props: { addToDataset: createAddToDataset(), withForm: true } })
		await openDialog(user)
		const preview = await waitForPreview()
		await document.fonts.ready

		const { width, height } = preview.getBoundingClientRect()

		expect(window.innerHeight).toBe(360)
		expect(height).toBeCloseTo((width * 9) / 16, 0)
	})
})

describe('AddToDatasetDialog confirm', () => {
	const rejectConfirm = async () => {
		throw new Error('permission denied')
	}

	const confirmRejected = async () => {
		const user = userEvent.setup()
		render(Host, {
			props: { addToDataset: createAddToDataset({ onConfirm: rejectConfirm }) },
		})
		const dialog = await openDialog(user)
		await waitForPreview()
		await user.click(screen.getByRole('button', { name: 'Add' }))
		await tick()
		return dialog
	}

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

	const startAdding = async () => {
		const user = userEvent.setup()
		const onConfirm = vi.fn(() => new Promise<void>(() => {}))
		render(Host, { props: { addToDataset: createAddToDataset({ onConfirm }) } })
		const trigger = screen.getByRole('button', { name: 'Add to dataset' })
		await openDialog(user)
		await waitForPreview()
		await user.click(screen.getByRole('button', { name: 'Add' }))
		return { user, onConfirm, trigger }
	}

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
		const { user, onConfirm } = await startAdding()

		await user.click(screen.getByRole('button', { name: 'Adding' }))

		expect(onConfirm).toHaveBeenCalledOnce()
	})
})

describe('AddToDatasetDialog capture', () => {
	const failCapture = async (): Promise<MediaFrameCapture> => {
		throw new Error('GetImages timed out')
	}

	it('reports a failed capture to the section', async () => {
		const user = userEvent.setup()
		const { reporter, messages } = recordingReporter()
		render(Host, {
			props: { reporter, addToDataset: createAddToDataset({ capture: failCapture }) },
		})

		await openDialog(user)
		await tick()

		expect(messages()).toContain('GetImages timed out')
	})

	it('holds Add back with the reason when the capture failed', async () => {
		const user = userEvent.setup()
		render(Host, { props: { addToDataset: createAddToDataset({ capture: failCapture }) } })

		await openDialog(user)
		await tick()

		const add = screen.getByRole('button', { name: 'Add' })
		expect(screen.getByText('The frame could not be captured.')).toBeVisible()
		expect(add).toHaveAttribute('aria-disabled', 'true')
		expect(add).toHaveAccessibleDescription('The frame could not be captured.')
	})
})
