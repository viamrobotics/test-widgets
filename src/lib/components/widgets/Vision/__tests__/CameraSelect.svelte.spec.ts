import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { CameraChoice } from '../camera-choice.svelte'

import CameraSelect from '../CameraSelect.svelte'

const choiceOf = (cameraName: string, cameras: string[] = ['cam-1', 'cam-2']) => {
	const pick = vi.fn<CameraChoice['pick']>()
	const choice: CameraChoice = { cameras, cameraName, pick }
	return { choice, pick }
}

const openCamera = async () => {
	await userEvent.click(screen.getByRole('combobox', { name: 'Camera' }))
	return screen.findByRole('listbox')
}

describe('CameraSelect', () => {
	it('shows Default camera while the choice is the empty name', () => {
		const { choice } = choiceOf('')

		render(CameraSelect, { props: { choice } })

		expect(screen.getByRole('combobox', { name: 'Camera' })).toHaveTextContent('Default camera')
	})

	it("shows the choice's camera name", () => {
		const { choice } = choiceOf('cam-2')

		render(CameraSelect, { props: { choice } })

		expect(screen.getByRole('combobox', { name: 'Camera' })).toHaveTextContent('cam-2')
	})

	it('lists Default camera first, then each camera in order', async () => {
		const { choice } = choiceOf('')
		render(CameraSelect, { props: { choice } })

		const listbox = await openCamera()

		expect(
			within(listbox)
				.getAllByRole('option')
				.map((option) => option.textContent.trim())
		).toEqual(['Default camera', 'cam-1', 'cam-2'])
	})

	it('picks the camera name that is chosen', async () => {
		const { choice, pick } = choiceOf('')
		render(CameraSelect, { props: { choice } })
		const listbox = await openCamera()

		await userEvent.click(within(listbox).getByRole('option', { name: 'cam-2' }))

		expect(pick).toHaveBeenCalledExactlyOnceWith('cam-2')
	})

	it('picks the empty name when Default camera is chosen', async () => {
		const { choice, pick } = choiceOf('cam-1')
		render(CameraSelect, { props: { choice } })
		const listbox = await openCamera()

		await userEvent.click(within(listbox).getByRole('option', { name: 'Default camera' }))

		expect(pick).toHaveBeenCalledExactlyOnceWith('')
	})

	it('lists only Default camera when the machine has no cameras', async () => {
		const { choice } = choiceOf('', [])
		render(CameraSelect, { props: { choice } })

		const listbox = await openCamera()

		expect(within(listbox).getAllByRole('option')).toHaveLength(1)
		expect(within(listbox).getByRole('option', { name: 'Default camera' })).toBeInTheDocument()
	})
})
