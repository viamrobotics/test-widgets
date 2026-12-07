import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../Download.svelte'
import { pcd } from './fixtures/pcd.ts'

const data = new TextEncoder().encode(pcd)

function button() {
	return screen.getByRole('button', { name: 'Download raw data' })
}

function spyOnDownload() {
	const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:pcd')
	const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
	const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
	return { createObjectURL, revokeObjectURL, click }
}

describe('<Download>', () => {
	it('saves the bytes it is given as a pointcloud.pcd file', async () => {
		const { createObjectURL } = spyOnDownload()
		render(Subject, { data })

		await userEvent.click(button())

		const file = createObjectURL.mock.calls[0]?.[0]
		if (!(file instanceof File)) throw new Error('Expected the download to build a File')
		expect(file.name).toBe('pointcloud.pcd')
		expect(file.type).toBe('pointcloud/pcd')
		expect(new Uint8Array(await file.arrayBuffer())).toEqual(data)
	})

	it('hands the file to the browser as a download named pointcloud.pcd', async () => {
		const { click, revokeObjectURL } = spyOnDownload()
		render(Subject, { data })

		await userEvent.click(button())

		const [anchor] = click.mock.contexts
		if (!(anchor instanceof HTMLAnchorElement)) throw new Error('Expected an anchor to be clicked')
		expect(anchor.download).toBe('pointcloud.pcd')
		expect(anchor.href).toBe('blob:pcd')
		expect(revokeObjectURL).toHaveBeenCalledWith('blob:pcd')
	})

	it('holds the button back with the reason before a point cloud has loaded', () => {
		render(Subject, { data: undefined })

		expect(button()).toBeDisabled()
		expect(button()).not.toHaveAttribute('disabled')
		expect(button()).not.toHaveAttribute('aria-busy')
		expect(button()).toHaveAccessibleDescription('No point cloud has loaded yet.')
	})

	it('saves nothing when pressed before a point cloud has loaded', async () => {
		const { createObjectURL, click } = spyOnDownload()
		render(Subject, { data: undefined })

		await userEvent.click(button())

		expect(createObjectURL).not.toHaveBeenCalled()
		expect(click).not.toHaveBeenCalled()
	})
})
