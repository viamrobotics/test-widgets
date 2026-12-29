import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { expectHeldBack } from '#lib/components/__tests__/fixtures/expect-held-back.js'
import { executeButton } from '#lib/components/__tests__/fixtures/locators.js'
import { describe, expect, it, type Mock, vi } from 'vitest'

import type { ChosenImage } from '../ChosenImageInput.svelte'

import ChosenImageInput from '../ChosenImageInput.svelte'
import {
	chooseFile,
	createImageFile,
	IMAGE_HEIGHT,
	IMAGE_WIDTH,
} from './fixtures/choose-image-file'

function renderInput(props: { blockedReason?: string; statusText?: string } = {}): {
	container: HTMLElement
	onexecute: Mock<(image: ChosenImage) => void>
} {
	const onexecute = vi.fn<(image: ChosenImage) => void>()
	const { container } = render(ChosenImageInput, {
		props: {
			blockedReason: undefined,
			statusText: '',
			isFailure: false,
			onexecute,
			...props,
		},
	})

	return { container, onexecute }
}

async function chooseImage(container: HTMLElement, name = 'cat.png') {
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
		expect(field).toHaveAccessibleDescription('notes.txt is not a JPEG or PNG image')
	})

	it.each([
		{ how: 'hovered', open: (field: HTMLElement) => userEvent.hover(field) },
		{ how: 'focused', open: (field: HTMLElement) => fireEvent.focusIn(field) },
	])('opens the read error when the field is $how', async ({ open }) => {
		const { container } = renderInput()
		await chooseFile(container, new File(['text'], 'notes.txt', { type: 'text/plain' }))
		const field = screen.getByLabelText('Image')
		await waitFor(() => expect(field).toBeInvalid())

		await open(field)

		expect(await screen.findByRole('tooltip')).toHaveTextContent(
			'notes.txt is not a JPEG or PNG image'
		)
	})

	it('holds Execute back with the read error for a file that is not a JPEG or PNG', async () => {
		const { container } = renderInput()

		await chooseFile(container, new File(['text'], 'notes.txt', { type: 'text/plain' }))

		await waitFor(() => expectHeldBack(executeButton(), 'notes.txt is not a JPEG or PNG image'))
	})

	it('marks an image the browser cannot decode invalid and holds Execute back', async () => {
		const { container } = renderInput()

		await chooseFile(container, new File(['not a png'], 'broken.png', { type: 'image/png' }))

		const field = await screen.findByLabelText('Image')
		await waitFor(() => expect(field).toBeInvalid())
		expect(field).toHaveAccessibleDescription('The source image cannot be decoded.')
		expectHeldBack(executeButton(), 'The source image cannot be decoded.')
	})

	it('holds Execute back until an image is chosen', () => {
		renderInput()

		expect(screen.getByLabelText('Image')).toBeInTheDocument()
		expectHeldBack(executeButton(), 'Choose an image first.')
	})

	it('holds Execute back with the reason its host gives, once an image is chosen', async () => {
		const { container, onexecute } = renderInput({
			blockedReason: 'Wait for the request in flight to finish.',
		})

		await chooseFile(container, await createImageFile())

		await waitFor(() =>
			expectHeldBack(executeButton(), 'Wait for the request in flight to finish.')
		)
		await fireEvent.click(executeButton())

		expect(onexecute).not.toHaveBeenCalled()
	})

	it('sends nothing when an image is chosen, only on Execute', async () => {
		const { container, onexecute } = renderInput()

		await chooseImage(container)

		expect(onexecute).not.toHaveBeenCalled()
	})

	it('hands Execute the file, its bytes, natural size, and mime type', async () => {
		const { container, onexecute } = renderInput()
		const file = await chooseImage(container)

		await fireEvent.click(executeButton())

		expect(onexecute).toHaveBeenCalledExactlyOnceWith({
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

		expectHeldBack(executeButton(), 'Choose an image first.')
	})

	it('keeps the latest pick when an earlier one is still being read', async () => {
		const { container, onexecute } = renderInput()
		await chooseFile(container, await createImageFile('slow.png', 4000, 3000))
		const second = await createImageFile('fast.png', 40, 30)

		await chooseFile(container, second)
		await waitFor(() => expect(executeButton()).toBeEnabled())
		await fireEvent.click(executeButton())

		expect(onexecute).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ file: second, width: 40, height: 30 })
		)
	})

	it('draws the status text under Execute', () => {
		renderInput({ statusText: 'Getting detections.' })

		expect(screen.getByTestId('status-line')).toHaveTextContent('Getting detections.')
	})
})
