import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { SlamClient } from '@viamrobotics/sdk'
import { isShowingProgress } from '#lib/components/__tests__/fixtures/is-showing-progress.js'
import { isWholeRightOf } from '#lib/components/__tests__/fixtures/is-whole-right-of.js'
import { shownStatusText, statusText } from '#lib/components/__tests__/fixtures/locators.js'
import { renderInPane } from '#lib/components/__tests__/fixtures/render-in-pane.js'
import {
	holdRefetches,
	queryRequest,
	refetchCall,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetPointCloudMapWidget.svelte'

function renderSubject() {
	render(Subject, { props: { partID: 'test-part', resourceName: 'test-slam' } })
}

function queryButton() {
	return screen.getByRole('button', { name: 'Get point cloud map' })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

vi.mock('../../PCD/PCDWidget.svelte', async () => {
	const stub = await import('../../Camera/__tests__/fixtures/GetPCDStub.svelte')
	return { default: stub.default }
})

describe('SLAM GetPointCloudMap widget', () => {
	beforeEach(() => {
		stageQuery(SlamClient, 'getPointCloudMap', { data: new Uint8Array([1, 2, 3]) })
	})

	it('draws an empty view and fetches nothing until the button is pressed', () => {
		renderSubject()

		expect(queryRequest('getPointCloudMap').fetches).toBe(0)
		expect(screen.getByTestId('pcd')).not.toHaveAttribute('data-bytes')
	})

	it('holds back the button while a fetch is in flight', async () => {
		holdRefetches('getPointCloudMap')
		renderSubject()
		await userEvent.click(queryButton())
		await refetchCall('getPointCloudMap').resolve()
		await userEvent.click(queryButton())

		await userEvent.click(queryButton())

		expect(queryButton()).toBeDisabled()
		expect(queryButton()).not.toHaveAttribute('disabled')
		expect(queryButton()).not.toHaveAttribute('aria-busy')
		expect(queryButton()).toHaveAccessibleDescription(
			'Wait for the point cloud map in flight to finish.'
		)

		expect(queryRequest('getPointCloudMap').fetches).toBe(2)
		expect(isShowingProgress(queryButton())).toBe(true)
		expect(statusText()).toBe('Getting point cloud map.')
		expect(shownStatusText()).toBe('')
	})

	it('says the fetch failed', async () => {
		stageQuery(SlamClient, 'getPointCloudMap', { error: new Error('slam unreachable') })
		renderSubject()

		await userEvent.click(queryButton())

		await expect
			.poll(() => screen.getByTestId('status-line').textContent.trim())
			.toBe('Get point cloud map failed')
	})

	it('hides its failure while another widget fetches the same map', async () => {
		stageQuery(SlamClient, 'getPointCloudMap', { error: new Error('slam unreachable') })
		renderSubject()
		await userEvent.click(queryButton())
		await expect.poll(() => shownStatusText()).toBe('Get point cloud map failed')

		stageQuery(SlamClient, 'getPointCloudMap', { data: new Uint8Array([1]), refetching: true })

		await expect.poll(() => isShowingProgress(queryButton())).toBe(true)
		expect(shownStatusText()).toBe('')
	})

	it('tells only a screen reader that the fetch succeeded', async () => {
		renderSubject()

		await userEvent.click(queryButton())

		await expect.poll(statusText).toBe('Got point cloud map.')
		expect(shownStatusText()).toBe('')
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

			await userEvent.click(queryButton())

			expect(queryRequest('getPointCloudMap').fetches).toBe(1)
			expect(queryRequest('getPointCloudMap').args).toEqual(args)
		}
	)

	it('shows the point cloud labeled with the resource after a fetch', async () => {
		renderSubject()

		await userEvent.click(queryButton())

		const pcd = screen.getByTestId('pcd')
		expect(pcd).toHaveAttribute('data-label', 'test-slam')
		await expect.poll(() => pcd.dataset.bytes).toBe('3')
	})

	it('replaces the point cloud when fetched again', async () => {
		renderSubject()
		await userEvent.click(queryButton())
		await expect.poll(() => screen.getByTestId('pcd').dataset.bytes).toBe('3')
		stageQuery(SlamClient, 'getPointCloudMap', { data: new Uint8Array([1, 2, 3, 4, 5]) })

		await userEvent.click(queryButton())

		await expect.poll(() => screen.getByTestId('pcd').dataset.bytes).toBe('5')
	})

	it('keeps the point cloud it shows when a refetch fails', async () => {
		renderSubject()
		await userEvent.click(queryButton())
		await expect.poll(() => screen.getByTestId('pcd').dataset.bytes).toBe('3')
		stageQuery(SlamClient, 'getPointCloudMap', {
			data: new Uint8Array([1, 2, 3]),
			error: new Error('slam unreachable'),
		})

		await userEvent.click(queryButton())

		await expect
			.poll(() => screen.getByTestId('status-line').textContent.trim())
			.toBe('Get point cloud map failed')

		expect(screen.getByTestId('pcd')).toHaveAttribute('data-bytes', '3')
	})

	it('shows a failure whole on the row of the button', async () => {
		stageQuery(SlamClient, 'getPointCloudMap', { error: new Error('slam unreachable') })
		await renderInPane(Subject)

		await userEvent.click(queryButton())

		const line = await screen.findByText('Get point cloud map failed')
		expect(isWholeRightOf(line, queryButton())).toBe(true)
	})
})
