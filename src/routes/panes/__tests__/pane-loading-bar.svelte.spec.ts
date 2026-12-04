import '../../../app.css'

import { render, within } from '@testing-library/svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Subject from '../pane-playground.svelte'
import { stubLoad } from './__fixtures__/stub-load.svelte'

vi.mock('#lib/common-widgets.js', () => import('./__fixtures__/no-common-widgets'))
vi.mock('#lib/resource-widgets.js', async () => {
	const { stubLoadingWidgetsForResource } =
		await import('./__fixtures__/stub-loading-widgets-for-resource')
	return { widgetsForResource: stubLoadingWidgetsForResource }
})

vi.mock('@viamrobotics/svelte-sdk', async (importOriginal) => {
	const { machineResources: resources } = await import('./__fixtures__/machine-resources.svelte')
	return {
		...(await importOriginal<typeof import('@viamrobotics/svelte-sdk')>()),
		useConnectionStatus: () => ({ current: 'connected' }),
		useResourceStatuses: () => ({ current: [] }),
		useMachineStatus: () => ({
			query: { isPending: false, error: null },
			get current() {
				return { resources: resources.current }
			},
		}),
	}
})

const PANE_ID = 'rdk:component:motor/motor-1::setPower'

const paneFrame = () => {
	const frame = document.querySelector(`[data-pane-id="${PANE_ID}"]`)
	if (!(frame instanceof HTMLElement)) throw new Error(`No frame for pane ${PANE_ID}`)
	return frame
}

const paneParts = () => {
	const frame = paneFrame()
	const header = frame.querySelector('[data-pane-header]')
	const content = within(frame).getByText('motor-1 widget')
	let scroller = content.parentElement
	while (scroller && getComputedStyle(scroller).overflowY !== 'auto') {
		scroller = scroller.parentElement
	}
	if (!header || !scroller) throw new Error(`No header or scrolling body in pane ${PANE_ID}`)
	return { frame, header, content, scroller }
}

const renderLoadingPane = async () => {
	render(Subject, { partID: 'part-1' })
	await document.fonts.ready
	return within(paneFrame()).getByRole('progressbar', { name: 'Loading' })
}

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
