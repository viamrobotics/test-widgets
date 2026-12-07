import '../../../app.css'

import { render, within } from '@testing-library/svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Subject from '../pane-playground.svelte'
import { stubLoad } from './fixtures/stub-load.svelte'

const paneId = 'rdk:component:motor/motor-1::setPower'

function paneFrame() {
	const frame = document.querySelector(`[data-pane-id="${paneId}"]`)
	if (!(frame instanceof HTMLElement)) throw new Error(`No frame for pane ${paneId}`)
	return frame
}

function paneParts() {
	const frame = paneFrame()
	const header = frame.querySelector('[data-pane-header]')
	const content = within(frame).getByText('motor-1 widget')
	let scroller = content.parentElement
	while (scroller && getComputedStyle(scroller).overflowY !== 'auto') {
		scroller = scroller.parentElement
	}

	if (!header || !scroller) throw new Error(`No header or scrolling body in pane ${paneId}`)
	return { frame, header, content, scroller }
}

async function renderLoadingPane() {
	render(Subject, { partID: 'part-1' })
	await document.fonts.ready
	return within(paneFrame()).getByRole('progressbar', { name: 'Loading' })
}

vi.mock('#lib/common-widgets.js', () => import('./fixtures/no-common-widgets'))

vi.mock('#lib/resource-widgets.js', async () => {
	const { stubLoadingWidgetsForResource } =
		await import('./fixtures/stub-loading-widgets-for-resource')

	return { widgetsForResource: stubLoadingWidgetsForResource }
})

vi.mock('@viamrobotics/svelte-sdk', async (importOriginal) => {
	const { machineResources: resources } = await import('./fixtures/machine-resources.svelte')
	return {
		...(await importOriginal<typeof import('@viamrobotics/svelte-sdk')>()),
		useConnectionStatus: () => ({ current: 'connected' }),
		useResourceStatuses: () => ({ current: [] }),
		useMachineStatus: () => ({
			get current() {
				return { resources: resources.current }
			},
			query: { isPending: false, error: null },
		}),
	}
})

afterEach(() => {
	stubLoad.reset()
})

describe('Pane loading bar', () => {
	it('draws the bar outside the scrolling body, out of flow', async () => {
		const bar = await renderLoadingPane()
		const { scroller } = paneParts()

		expect(scroller.contains(bar)).toBe(false)
		const pinned = bar.parentElement
		if (!pinned) throw new Error('No element around the bar')
		expect(getComputedStyle(pinned).position).toBe('absolute')
	})

	it('pins the bar under the header, with the body starting at the header bottom', async () => {
		const bar = await renderLoadingPane()
		const { header, scroller } = paneParts()
		const headerBottom = header.getBoundingClientRect().bottom

		expect(bar.getBoundingClientRect().top, 'the pane header bottom edge').toBe(headerBottom)
		expect(scroller.getBoundingClientRect().top, 'the pane header bottom edge').toBe(headerBottom)
	})

	it('keeps the body content where it is when the load ends', async () => {
		await renderLoadingPane()
		const loadingTop = paneParts().content.getBoundingClientRect().top

		stubLoad.isLoading = false
		await expect
			.poll(() => within(paneFrame()).queryByRole('progressbar', { name: 'Loading' }))
			.toBeNull()

		expect(
			paneParts().content.getBoundingClientRect().top,
			'the body content top while the bar was drawn'
		).toBe(loadingTop)
	})
})
