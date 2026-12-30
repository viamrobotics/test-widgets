import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { CameraClient } from '@viamrobotics/sdk'
import { openFrameOptions } from '#lib/components/__tests__/fixtures/frame-options.js'
import InPane from '#lib/components/__tests__/fixtures/InPane.svelte'
import { isShowingProgress } from '#lib/components/__tests__/fixtures/is-showing-progress.js'
import { isWholeRightOf } from '#lib/components/__tests__/fixtures/is-whole-right-of.js'
import {
	mutationCall,
	mutationCalls,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { describe, expect, it, vi } from 'vitest'

import { pcd } from '../../PCD/__tests__/fixtures/pcd'
import Subject from '../GetPointCloudWidget.svelte'
import Host from './fixtures/GetWidgetHost.svelte'

const pointCloud = new TextEncoder().encode(pcd)
const laterPointCloud = new TextEncoder().encode(`${pcd}\n4 5 6 4.2108e+06`)

function pressGetPointCloud() {
	return userEvent.click(screen.getByRole('button', { name: 'Get point cloud' }))
}

async function fetchPointCloud(data = pointCloud) {
	await pressGetPointCloud()
	await mutationCall('getPointCloud').resolve(data)
}

// Every live view of the camera reads the one query for its point cloud.
async function landLivePoll(poll: Parameters<typeof stageQuery<CameraClient, 'getPointCloud'>>[2]) {
	stageQuery(CameraClient, 'getPointCloud', poll)
	await tick()
}

async function downloadedPointCloud() {
	const createObjectURL = vi.spyOn(URL, 'createObjectURL')
	const options = within(openFrameOptions('test-camera'))
	await userEvent.click(options.getByRole('button', { name: 'Download raw data' }))
	const file = createObjectURL.mock.lastCall?.[0]
	if (!(file instanceof File)) throw new Error('No point cloud was downloaded')
	return new Uint8Array(await file.arrayBuffer())
}

async function renderWithFetchInFlight() {
	render(Host, { props: { widget: Subject } })
	await fetchPointCloud()
	await pressGetPointCloud()
}

vi.mock('@viamrobotics/svelte-sdk', async () => ({
	...(await import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')),
	createStreamClient: vi.fn(),
}))

describe('Camera GetPointCloud widget', () => {
	it('fetches nothing before Get point cloud is pressed', () => {
		render(Host, { props: { widget: Subject } })

		expect(mutationCalls()).toEqual([])
	})

	it('draws the frame with its actions held back before the first response', () => {
		render(Host, { props: { widget: Subject } })

		const options = within(openFrameOptions('test-camera'))
		expect(options.getByRole('button', { name: 'Screenshot' })).toBeDisabled()
		expect(options.getByRole('button', { name: 'Download raw data' })).toBeDisabled()
	})

	it('releases the frame actions once the point cloud lands', async () => {
		render(Host, { props: { widget: Subject } })

		await fetchPointCloud()

		const options = within(openFrameOptions('test-camera'))
		expect(options.getByRole('button', { name: 'Screenshot' })).not.toBeDisabled()
	})

	it('keeps the fetched point cloud when a live view polls the same camera', async () => {
		render(Host, { props: { widget: Subject } })
		await fetchPointCloud()
		await screen.findByRole('group', { name: 'test-camera' })

		await landLivePoll({ data: laterPointCloud })

		expect(await downloadedPointCloud()).toEqual(pointCloud)
	})

	it('shows no error when a live view of the same camera fails', async () => {
		render(Host, { props: { widget: Subject } })
		await fetchPointCloud()

		await landLivePoll({ error: new Error('no depth sensor') })

		expect(screen.getByRole('button', { name: 'GetPointCloud: No errors' })).toBeInTheDocument()
	})

	it('replaces the point cloud on the next press', async () => {
		render(Host, { props: { widget: Subject } })
		await fetchPointCloud()
		await screen.findByRole('group', { name: 'test-camera' })
		await landLivePoll({ data: laterPointCloud })

		await fetchPointCloud(laterPointCloud)

		expect(await downloadedPointCloud()).toEqual(laterPointCloud)
	})

	it('drops the point cloud when the widget changes to another camera', async () => {
		const { rerender } = render(InPane, {
			props: { widget: Subject, resourceName: 'camera-1' },
		})
		await fetchPointCloud()
		await screen.findByRole('group', { name: 'camera-1' })

		await rerender({ resourceName: 'camera-2' })

		const options = within(openFrameOptions('camera-2'))
		expect(options.getByRole('button', { name: 'Download raw data' })).toBeDisabled()
	})

	it('offers Add to dataset for getPointCloud and the camera through the dialog', async () => {
		render(Host, { props: { widget: Subject, onconfirmcapture: async () => {} } })
		await fetchPointCloud()

		await screen.findByRole('group', { name: 'test-camera' })
		const options = within(openFrameOptions('test-camera'))

		await userEvent.click(options.getByRole('button', { name: 'Add to dataset' }))

		expect(
			await screen.findByRole('dialog', { name: 'Add to dataset' })
		).toHaveAccessibleDescription(/^test-camera · getPointCloud/)
	})

	it('hides Add to dataset when the app provides no dataset context', async () => {
		render(Host, { props: { widget: Subject } })

		await fetchPointCloud()

		await screen.findByRole('group', { name: 'test-camera' })
		const options = within(openFrameOptions('test-camera'))
		expect(options.queryByRole('button', { name: 'Add to dataset' })).not.toBeInTheDocument()
	})

	it('drops a second press of Get point cloud while a fetch is in flight', async () => {
		await renderWithFetchInFlight()

		await pressGetPointCloud()

		expect(mutationCalls()).toHaveLength(2)
	})

	it('holds Get point cloud back with its reason while a fetch is in flight', async () => {
		await renderWithFetchInFlight()

		const button = screen.getByRole('button', { name: 'Get point cloud' })
		expect(button).toBeDisabled()
		expect(button).not.toHaveAttribute('disabled')
		expect(button).not.toHaveAttribute('aria-busy')
		expect(button).toHaveAccessibleDescription('Wait for the point cloud in flight to finish.')
	})

	it('shows progress on the button while a fetch is in flight', async () => {
		await renderWithFetchInFlight()

		const button = screen.getByRole('button', { name: 'Get point cloud' })
		expect(isShowingProgress(button)).toBe(true)
		expect(screen.getByText('Getting point cloud.')).toHaveClass('sr-only')
	})

	it('releases Get point cloud once the fetch settles', async () => {
		render(Host, { props: { widget: Subject } })

		await fetchPointCloud()

		const button = screen.getByRole('button', { name: 'Get point cloud' })
		await expect.poll(() => isShowingProgress(button)).toBe(false)
		expect(screen.getByText('Got point cloud.')).toHaveClass('sr-only')
		expect(button).not.toBeDisabled()
	})

	it('says a failed fetch failed and shows its error', async () => {
		render(Host, { props: { widget: Subject } })
		await pressGetPointCloud()

		await mutationCall('getPointCloud').reject(new Error('no depth sensor'))

		expect(await screen.findByText('Get point cloud failed')).toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Get point cloud' })).not.toBeDisabled()
		expect(
			screen.getByRole('button', { name: 'GetPointCloud: 1 error, show details' })
		).toBeInTheDocument()
	})

	it('shows a failure whole on the row of the button', async () => {
		render(Host, { props: { widget: Subject } })
		await document.fonts.ready
		await pressGetPointCloud()

		await mutationCall('getPointCloud').reject(new Error('no camera'))

		const line = await screen.findByText('Get point cloud failed')
		expect(isWholeRightOf(line, screen.getByRole('button', { name: 'Get point cloud' }))).toBe(true)
	})
})
