import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { SlamClient } from '@viamrobotics/sdk'
import {
	holdRefetches,
	queryRequest,
	refetchCall,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetPointCloudMapWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

vi.mock('../../PCD/PCDWidget.svelte', async () => {
	const stub = await import('../../Camera/__tests__/__fixtures__/GetPCDStub.svelte')
	return { default: stub.default }
})

const renderSubject = () =>
	render(Subject, { props: { partID: 'test-part', resourceName: 'test-slam' } })

const getButton = () => screen.getByRole('button', { name: 'Get point cloud map' })

describe('SLAM GetPointCloudMap widget', () => {
	beforeEach(() => {
		stageQuery(SlamClient, 'getPointCloudMap', { data: new Uint8Array([1, 2, 3]) })
	})

	it('shows no view and fetches nothing until the button is pressed', () => {
		renderSubject()

		expect(queryRequest('getPointCloudMap').fetches).toBe(0)
		expect(screen.queryByTestId('pcd')).not.toBeInTheDocument()
	})

	it('holds back the button while a fetch is in flight', async () => {
		holdRefetches('getPointCloudMap')
		renderSubject()
		await userEvent.click(getButton())
		await refetchCall('getPointCloudMap').resolve()
		await userEvent.click(getButton())

		await userEvent.click(getButton())

		expect(getButton()).toBeDisabled()
		expect(getButton()).not.toHaveAttribute('disabled')
		expect(getButton()).not.toHaveAttribute('aria-busy')
		expect(getButton()).toHaveAccessibleDescription(
			'Wait for the point cloud map in flight to finish.'
		)
		expect(queryRequest('getPointCloudMap').fetches).toBe(2)
		expect(screen.getByTestId('status-line').textContent.trim()).toBe('Getting point cloud map.')
	})

	it('says the fetch failed', async () => {
		stageQuery(SlamClient, 'getPointCloudMap', { error: new Error('slam unreachable') })
		renderSubject()

		await userEvent.click(getButton())

		await expect
			.poll(() => screen.getByTestId('status-line').textContent.trim())
			.toBe('Get point cloud map failed')
	})

	it.each([
		{ isChecked: false, args: [false] },
		{ isChecked: true, args: [true] },
	])(
		'fetches with the checkbox value when it is checked: $isChecked',
		async ({ isChecked, args }) => {
			renderSubject()
			if (isChecked) {
				await userEvent.click(screen.getByRole('checkbox', { name: 'Return edited map' }))
			}

			await userEvent.click(getButton())

			expect(queryRequest('getPointCloudMap').fetches).toBe(1)
			expect(queryRequest('getPointCloudMap').args).toEqual(args)
		}
	)

	it('shows the point cloud labeled with the resource after a fetch', async () => {
		renderSubject()

		await userEvent.click(getButton())

		const pcd = await screen.findByTestId('pcd')
		expect(pcd).toHaveAttribute('data-label', 'test-slam')
		expect(pcd).toHaveAttribute('data-bytes', '3')
	})

	it('replaces the point cloud when fetched again', async () => {
		renderSubject()
		await userEvent.click(getButton())
		await screen.findByTestId('pcd')
		stageQuery(SlamClient, 'getPointCloudMap', { data: new Uint8Array([1, 2, 3, 4, 5]) })

		await userEvent.click(getButton())

		await expect.poll(() => screen.getByTestId('pcd').dataset.bytes).toBe('5')
	})

	it('keeps the point cloud it shows when a refetch fails', async () => {
		renderSubject()
		await userEvent.click(getButton())
		await screen.findByTestId('pcd')
		stageQuery(SlamClient, 'getPointCloudMap', {
			data: new Uint8Array([1, 2, 3]),
			error: new Error('slam unreachable'),
		})

		await userEvent.click(getButton())

		await expect
			.poll(() => screen.getByTestId('status-line').textContent.trim())
			.toBe('Get point cloud map failed')
		expect(screen.getByTestId('pcd')).toHaveAttribute('data-bytes', '3')
	})
})
