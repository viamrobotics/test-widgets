import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import { describe, expect, it, type Mock, vi } from 'vitest'

import type { ChosenImage } from '../ChosenImageInput.svelte'

import ChosenImageInput from '../ChosenImageInput.svelte'
import {
	chooseFile,
	createImageFile,
	IMAGE_HEIGHT,
	IMAGE_WIDTH,
} from './__fixtures__/choose-image-file'

const renderInput = (
	props: { blockedReason?: string; statusText?: string } = {}
): { container: HTMLElement; onExecute: Mock<(image: ChosenImage) => void> } => {
	const onExecute = vi.fn<(image: ChosenImage) => void>()
	const { container } = render(ChosenImageInput, {
		props: { blockedReason: undefined, statusText: '', onExecute, ...props },
	})
	return { container, onExecute }
}

const executeButton = () => screen.getByRole('button', { name: 'Execute' })

const expectHeldBack = (reason: string) => {
	expect(executeButton()).toBeDisabled()
	expect(executeButton()).not.toHaveAttribute('disabled')
	expect(executeButton()).not.toHaveAttribute('aria-busy')
	expect(executeButton()).toHaveAccessibleDescription(reason)
}

const chooseImage = async (container: HTMLElement, name = 'cat.png') => {
	const file = await createImageFile(name)
	await chooseFile(container, file)
	await waitFor(() => expect(executeButton()).toBeEnabled())
	return file
}

describe('ChosenImageInput', () => {
	it('marks a file that is not a JPEG or PNG invalid and names it', async () => {
		const { container } = renderInput()

		await chooseFile(container, new File(['text'], 'notes.txt', { type: 'text/plain' }))

		const field = await screen.findByLabelText('Image')
		expect(field).toBeInvalid()
		expect(screen.getByText('notes.txt is not a JPEG or PNG image')).toBeVisible()
		expect(field).toHaveAccessibleDescription('notes.txt is not a JPEG or PNG image')
	})

	it('holds Execute back with the read error for a file that is not a JPEG or PNG', async () => {
		const { container } = renderInput()

		await chooseFile(container, new File(['text'], 'notes.txt', { type: 'text/plain' }))

		await waitFor(() => expectHeldBack('notes.txt is not a JPEG or PNG image'))
	})

	it('marks an image the browser cannot decode invalid and holds Execute back', async () => {
		const { container } = renderInput()

		await chooseFile(container, new File(['not a png'], 'broken.png', { type: 'image/png' }))

		const field = await screen.findByLabelText('Image')
		await waitFor(() => expect(field).toBeInvalid())
		expect(field).toHaveAccessibleDescription('The source image cannot be decoded.')
		expectHeldBack('The source image cannot be decoded.')
	})

	it('holds Execute back until an image is chosen', () => {
		renderInput()

		expect(screen.getByLabelText('Image')).toBeInTheDocument()
		expectHeldBack('Choose an image first.')
	})

	it('holds Execute back with the reason its host gives, once an image is chosen', async () => {
		const { container, onExecute } = renderInput({
			blockedReason: 'Wait for the request in flight to finish.',
		})
		await chooseFile(container, await createImageFile())

		await waitFor(() => expectHeldBack('Wait for the request in flight to finish.'))
		await fireEvent.click(executeButton())

		expect(onExecute).not.toHaveBeenCalled()
	})

	it('sends nothing when an image is chosen, only on Execute', async () => {
		const { container, onExecute } = renderInput()

		await chooseImage(container)

		expect(onExecute).not.toHaveBeenCalled()
	})

	it('hands Execute the file, its bytes, natural size, and mime type', async () => {
		const { container, onExecute } = renderInput()
		const file = await chooseImage(container)

		await fireEvent.click(executeButton())

		expect(onExecute).toHaveBeenCalledExactlyOnceWith({
			file,
			bytes: new Uint8Array(await file.arrayBuffer()),
			width: IMAGE_WIDTH,
			height: IMAGE_HEIGHT,
			mimeType: 'image/png',
		})
	})

	it('holds Execute back again as soon as a new image is picked', async () => {
		const { container } = renderInput()
		await chooseImage(container)

		await chooseFile(container, await createImageFile('next.png', 4000, 3000))

		expectHeldBack('Choose an image first.')
	})

	it('keeps the latest pick when an earlier one is still being read', async () => {
		const { container, onExecute } = renderInput()
		await chooseFile(container, await createImageFile('slow.png', 4000, 3000))
		const second = await createImageFile('fast.png', 40, 30)

		await chooseFile(container, second)
		await waitFor(() => expect(executeButton()).toBeEnabled())
		await fireEvent.click(executeButton())

		expect(onExecute).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ file: second, width: 40, height: 30 })
		)
	})

	it('draws the status text under Execute', () => {
		renderInput({ statusText: 'Getting detections.' })

		expect(screen.getByTestId('status-line')).toHaveTextContent('Getting detections.')
	})
})
