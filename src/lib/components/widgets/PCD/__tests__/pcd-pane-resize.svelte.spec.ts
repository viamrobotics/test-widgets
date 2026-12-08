import '../../../../../app.css'

import { render } from '@testing-library/svelte'
import { describe, expect, it } from 'vitest'

import type { MediaFitState } from '../../../MediaFrame/media-fit.svelte'

import { CANVAS_FITS } from '../../../MediaFrame/media-fit'
import Subject from './fixtures/PCDWidgetInProvider.svelte'
import { pcd } from './fixtures/pcd.ts'

const data = new TextEncoder().encode(pcd)

function findCanvas() {
	const canvas = document.querySelector('canvas')
	if (!canvas) throw new Error('No canvas rendered')
	return canvas
}

function renderPane(props: { fit?: MediaFitState } = {}) {
	const { container } = render(Subject, { data, label: 'GetPointCloud', ...props })
	const pane = container.firstElementChild
	if (!(pane instanceof HTMLElement)) throw new Error('No pane rendered')
	return pane
}

describe('<PCDWidget> in a resizing pane', () => {
	it('keeps the canvas as wide as its container when the container grows', async () => {
		const pane = renderPane()
		pane.style.width = '320px'
		await expect.poll(() => findCanvas().clientWidth).toBe(320)

		pane.style.width = '480px'

		await expect.poll(() => findCanvas().clientWidth).toBe(480)
		await expect.poll(() => findCanvas().clientHeight).toBe(480)
	})

	it('keeps the canvas as wide as its container when the container shrinks', async () => {
		const pane = renderPane()
		pane.style.width = '480px'
		await expect.poll(() => findCanvas().clientWidth).toBe(480)

		pane.style.width = '320px'

		await expect.poll(() => findCanvas().clientWidth).toBe(320)
		await expect.poll(() => findCanvas().clientHeight).toBe(320)
	})

	it('fills the height its pane gives it under Fit instead of holding the square', async () => {
		const pane = renderPane({ fit: { current: 'fit', fits: CANVAS_FITS } })

		pane.style.width = '320px'
		pane.style.height = '640px'

		await expect.poll(() => findCanvas().clientHeight - findCanvas().clientWidth).toBeGreaterThan(0)
	})
})
