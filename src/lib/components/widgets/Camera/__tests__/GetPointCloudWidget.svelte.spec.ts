import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { CameraClient } from '@viamrobotics/sdk'
import { openFrameOptions } from '#lib/components/__tests__/fixtures/frame-options.js'
import {
	holdRefetches,
	queryRequest,
	refetchCall,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { pcd } from '../../PCD/__tests__/fixtures/pcd'
import Subject from '../GetPointCloudWidget.svelte'
import Host from './fixtures/GetWidgetHost.svelte'

const pointCloud = new TextEncoder().encode(pcd)

function pressGetPointCloud() {
	return userEvent.click(screen.getByRole('button', { name: 'Get point cloud' }))
}

function stagePointCloud() {
	stageQuery(CameraClient, 'getPointCloud', { data: pointCloud })
}

async function renderWithFetchInFlight() {
	stageQuery(CameraClient, 'getPointCloud', { settled: true })
	render(Host, { props: { widget: Subject } })
	await pressGetPointCloud()
	holdRefetches('getPointCloud')
	await pressGetPointCloud()
}

vi.mock('@viamrobotics/svelte-sdk', async () => ({
	...(await import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')),
	createStreamClient: vi.fn(),
}))

describe('Camera GetPointCloud widget', () => {
	it('fetches nothing before Get point cloud is pressed', () => {
		stagePointCloud()

		render(Host, { props: { widget: Subject } })

		expect(queryRequest('getPointCloud').fetches).toBe(0)
	})

	it('draws no point cloud frame before the first response', () => {
		render(Host, { props: { widget: Subject } })

		expect(screen.queryByRole('group', { name: 'test-camera' })).not.toBeInTheDocument()
	})

	it('shows the point cloud frame labeled with the camera after the button is pressed', async () => {
		stagePointCloud()
		render(Host, { props: { widget: Subject } })

		await pressGetPointCloud()

		expect(await screen.findByRole('group', { name: 'test-camera' })).toBeInTheDocument()
	})

	it('offers Add to dataset for getPointCloud and the camera through the dialog', async () => {
		stagePointCloud()
		render(Host, { props: { widget: Subject, onconfirmcapture: async () => {} } })
		await pressGetPointCloud()

		await screen.findByRole('group', { name: 'test-camera' })
		const options = within(openFrameOptions('test-camera'))

		await userEvent.click(options.getByRole('button', { name: 'Add to dataset' }))

		expect(
			await screen.findByRole('dialog', { name: 'Add to dataset' })
		).toHaveAccessibleDescription(/^test-camera · getPointCloud/)
	})

	it('hides Add to dataset when the app provides no dataset context', async () => {
		stagePointCloud()
		render(Host, { props: { widget: Subject } })

		await pressGetPointCloud()

		await screen.findByRole('group', { name: 'test-camera' })
		const options = within(openFrameOptions('test-camera'))
		expect(options.queryByRole('button', { name: 'Add to dataset' })).not.toBeInTheDocument()
	})

	it('drops a second press of Get point cloud while a fetch is in flight', async () => {
		await renderWithFetchInFlight()

		await pressGetPointCloud()

		expect(queryRequest('getPointCloud').fetches).toBe(2)
	})

	it('holds Get point cloud back with its reason while a fetch is in flight', async () => {
		await renderWithFetchInFlight()

		const button = screen.getByRole('button', { name: 'Get point cloud' })
		expect(button).toBeDisabled()
		expect(button).not.toHaveAttribute('disabled')
		expect(button).not.toHaveAttribute('aria-busy')
		expect(button).toHaveAccessibleDescription('Wait for the point cloud in flight to finish.')
	})

	it('says Getting point cloud. while a fetch is in flight', async () => {
		await renderWithFetchInFlight()

		expect(screen.getByText('Getting point cloud.')).toBeInTheDocument()
	})

	it('releases Get point cloud once the fetch settles', async () => {
		holdRefetches('getPointCloud')
		render(Host, { props: { widget: Subject } })
		await pressGetPointCloud()
		stagePointCloud()

		await refetchCall('getPointCloud').resolve()

		await expect.poll(() => screen.queryByText('Getting point cloud.')).not.toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Get point cloud' })).not.toBeDisabled()
	})

	it('writes Get point cloud failed to the status line when the fetch returns an error', async () => {
		stageQuery(CameraClient, 'getPointCloud', { error: new Error('no depth sensor') })
		render(Host, { props: { widget: Subject } })

		await pressGetPointCloud()

		expect(await screen.findByText('Get point cloud failed')).toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Get point cloud' })).not.toBeDisabled()
	})
})
