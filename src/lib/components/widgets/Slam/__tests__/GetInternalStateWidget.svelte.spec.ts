import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { slamApi, SlamClient } from '@viamrobotics/sdk'
import { isShowingProgress } from '#lib/components/__tests__/fixtures/is-showing-progress.js'
import { isWholeRightOf } from '#lib/components/__tests__/fixtures/is-whole-right-of.js'
import {
	shownStatusText,
	statusLine,
	statusText,
} from '#lib/components/__tests__/fixtures/locators.js'
import {
	holdRefetches,
	queryRequest,
	refetchCall,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetInternalStateWidget.svelte'

const BYTES_PER_KB = 1024

const clickedLinks: HTMLAnchorElement[] = []

function stageFileType(internalStateFileType: string) {
	stageQuery(SlamClient, 'getProperties', {
		data: new slamApi.GetPropertiesResponse({
			cloudSlam: false,
			mappingMode: slamApi.MappingMode.LOCALIZE_ONLY,
			internalStateFileType,
			sensorInfo: [],
		}),
	})
}

function stageInternalState(kilobytes: number) {
	stageQuery(SlamClient, 'getInternalState', { data: new Uint8Array(kilobytes * BYTES_PER_KB) })
}

async function downloadThenFail() {
	renderSubject()
	await userEvent.click(downloadButton())
	await screen.findByText('KB')
	stageQuery(SlamClient, 'getInternalState', { error: new Error('slam unreachable') })
	await userEvent.click(downloadButton())
	await expect.poll(() => statusLine().textContent.trim()).toBe('Download failed')
}

function renderSubject() {
	render(Subject, { props: { partID: 'test-part', resourceName: 'test-slam' } })
}

function downloadButton() {
	return screen.getByRole('button', { name: 'Download internal state' })
}

function lastDownload() {
	return screen.getByRole('group', { name: 'Last download' })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('SLAM GetInternalState widget', () => {
	beforeEach(() => {
		stageFileType('pbstream')
		stageInternalState(2)
		clickedLinks.length = 0
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function recordClick(
			this: HTMLAnchorElement
		) {
			clickedLinks.push(this)
		})
	})

	it('reads - with no unit before the first download', () => {
		renderSubject()

		expect(lastDownload()).toHaveTextContent('-')
		expect(screen.queryByText('KB')).not.toBeInTheDocument()
	})

	it('fetches nothing until Download is pressed', () => {
		renderSubject()

		expect(queryRequest('getInternalState').fetches).toBe(0)
	})

	it('saves the file as the resource name with its file type', async () => {
		renderSubject()

		await userEvent.click(downloadButton())

		await screen.findByText('KB')
		expect(clickedLinks).toHaveLength(1)
		expect(clickedLinks[0]?.download).toBe('test-slam-internal-state.pbstream')
	})

	it('saves the bytes the fetch returned', async () => {
		const createObjectURL = vi.spyOn(URL, 'createObjectURL')
		renderSubject()

		await userEvent.click(downloadButton())

		await screen.findByText('KB')
		const [blob] = createObjectURL.mock.calls[0] ?? []
		if (!(blob instanceof Blob)) throw new Error('No file was saved')
		expect(blob.size).toBe(2048)
	})

	it('reads the size in KB after a download', async () => {
		renderSubject()

		await userEvent.click(downloadButton())

		await screen.findByText('KB')
		expect(within(lastDownload()).getByText('2.0')).toBeInTheDocument()
		expect(within(lastDownload()).getByText('KB')).toBeInTheDocument()
	})

	it('replaces the readout with the size of a second download', async () => {
		renderSubject()
		await userEvent.click(downloadButton())
		await screen.findByText('KB')
		stageInternalState(5)

		await userEvent.click(downloadButton())

		await expect.poll(() => lastDownload().textContent).toContain('5.0')
	})

	it('holds back Download while the fetch is in flight', async () => {
		holdRefetches('getInternalState')
		renderSubject()
		await userEvent.click(downloadButton())
		await refetchCall('getInternalState').resolve()
		await userEvent.click(downloadButton())

		await userEvent.click(downloadButton())

		expect(downloadButton()).toBeDisabled()
		expect(downloadButton()).not.toHaveAttribute('disabled')
		expect(downloadButton()).not.toHaveAttribute('aria-busy')
		expect(downloadButton()).toHaveAccessibleDescription(
			'Wait for the download in flight to finish.'
		)

		expect(queryRequest('getInternalState').fetches).toBe(2)
		expect(isShowingProgress(downloadButton())).toBe(true)
		expect(statusText()).toBe('Downloading.')
		expect(shownStatusText()).toBe('')
	})

	it.each([
		{ fileType: '.pbstream', extension: 'pbstream' },
		{ fileType: '', extension: 'bin' },
	])(
		'names the file with the $extension extension for the file type "$fileType"',
		async ({ fileType, extension }) => {
			stageFileType(fileType)
			renderSubject()

			await userEvent.click(downloadButton())

			expect(clickedLinks[0]?.download).toBe(`test-slam-internal-state.${extension}`)
		}
	)

	it('does not save or change the readout when the fetch returns nothing', async () => {
		stageQuery(SlamClient, 'getInternalState', { settled: true })
		renderSubject()

		await userEvent.click(downloadButton())

		expect(clickedLinks).toHaveLength(0)
		expect(lastDownload()).toHaveTextContent('-')
	})

	it('tells only a screen reader that the download succeeded', async () => {
		renderSubject()

		await userEvent.click(downloadButton())

		await expect.poll(statusText).toBe('Downloaded.')
		expect(shownStatusText()).toBe('')
	})

	describe('after a failed refetch that follows a download', () => {
		it('hides the failure while another widget downloads', async () => {
			await downloadThenFail()

			stageQuery(SlamClient, 'getInternalState', { data: new Uint8Array(1), refetching: true })

			await expect.poll(() => isShowingProgress(downloadButton())).toBe(true)
			expect(shownStatusText()).toBe('')
		})

		it('saves nothing more', async () => {
			await downloadThenFail()

			expect(clickedLinks).toHaveLength(1)
		})

		it('keeps Last download from the earlier download', async () => {
			await downloadThenFail()

			expect(lastDownload()).toHaveTextContent('2.0 KB')
		})
	})

	it('shows the query error in the section indicator', async () => {
		holdRefetches('getInternalState')
		renderSubject()
		await userEvent.click(downloadButton())
		await refetchCall('getInternalState').reject(new Error('slam unreachable'))

		expect(
			screen.getByRole('button', { name: 'GetInternalState: 1 error, show details' })
		).toBeInTheDocument()
	})

	it('shows no error indicator for a failed getProperties read', () => {
		stageQuery(SlamClient, 'getProperties', { error: new Error('properties unavailable') })

		renderSubject()

		expect(screen.queryByRole('button', { name: /\d+ errors?/iu })).not.toBeInTheDocument()
	})

	it('does not scroll horizontally in a pane with the widest readout and status', async () => {
		stageInternalState(50 * BYTES_PER_KB)
		const { root } = await renderInPane(Subject, { resourceName: 'test-slam' })
		await userEvent.click(downloadButton())
		await screen.findByText('KB')
		stageQuery(SlamClient, 'getInternalState', { error: new Error('slam unreachable') })
		await userEvent.click(downloadButton())
		await expect.poll(() => statusLine().textContent.trim()).toBe('Download failed')

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
	})

	it('shows a failure whole on the row of its button', async () => {
		stageQuery(SlamClient, 'getInternalState', { error: new Error('slam unreachable') })
		await renderInPane(Subject)
		await userEvent.click(downloadButton())
		await expect
			.poll(() => screen.getByTestId('status-line').textContent.trim())
			.toBe('Download failed')

		expect(isWholeRightOf(screen.getByTestId('status-line'), downloadButton())).toBe(true)
	})
})
