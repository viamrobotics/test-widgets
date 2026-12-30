import '../../../../../app.css'

import { render } from '@testing-library/svelte'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { cdp, page, userEvent } from 'vitest/browser'

import SlamMap2D from '../index.svelte'

const MAP_SIZE_PX = 300

const WIDE_MAP_SIZE_PX = 1000

interface Point {
	x: number
	y: number
}

/** Presses at the first point, moves through the rest, and releases at the last. */
async function dragThrough(canvas: HTMLCanvasElement, points: [Point, ...Point[]]) {
	const canvasRect = canvas.getBoundingClientRect()
	// The spec runs in an iframe, and the browser takes the pointer's position in the outer page.
	const frameRect = window.frameElement?.getBoundingClientRect()
	const left = (frameRect?.left ?? 0) + canvasRect.left
	const top = (frameRect?.top ?? 0) + canvasRect.top

	const send = async (type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', point: Point) =>
		cdp().send('Input.dispatchMouseEvent', {
			type,
			x: left + point.x,
			y: top + point.y,
			button: 'left',
			buttons: type === 'mouseReleased' ? 0 : 1,
			clickCount: 1,
		})

	await send('mousePressed', points[0])
	for (const point of points) await send('mouseMoved', point)
	await send('mouseReleased', points.at(-1) ?? points[0])
}

async function renderMap(sizePx = MAP_SIZE_PX) {
	const onclick = vi.fn()
	const { container } = render(SlamMap2D, { onclick, legendOpen: false })
	container.style.width = `${sizePx}px`
	container.style.height = `${sizePx}px`

	const canvas = await vi.waitFor(() => {
		const element = container.querySelector('canvas')
		if (element === null || element.clientHeight === 0)
			throw new Error('The map has no canvas yet.')
		return element
	})
	return { onclick, canvas }
}

// Real pointer input, because the pan controls capture the pointer and move the click off the canvas.
describe('SlamMap2D given real pointer input', () => {
	it('reports a press on the map', async () => {
		const { onclick, canvas } = await renderMap()

		await userEvent.click(canvas, { position: { x: 150, y: 100 } })

		expect(onclick).toHaveBeenCalledOnce()
	})

	it('reports nothing for a drag that pans the map', async () => {
		const { onclick, canvas } = await renderMap()

		await userEvent.dragAndDrop(canvas, canvas, {
			sourcePosition: { x: 60, y: 60 },
			targetPosition: { x: 200, y: 150 },
		})

		expect(onclick).not.toHaveBeenCalled()
	})

	it('reports nothing for a drag that pans away and ends where it began', async () => {
		const { onclick, canvas } = await renderMap()
		const clicked = vi.fn()
		canvas.parentElement?.addEventListener('click', clicked)

		await dragThrough(canvas, [
			{ x: 60, y: 60 },
			{ x: 200, y: 150 },
			{ x: 60, y: 60 },
		])

		await vi.waitFor(() => expect(clicked).toHaveBeenCalledOnce())
		expect(onclick).not.toHaveBeenCalled()
	})

	it('reports nothing for a short drag across a wide map', async () => {
		const originalSize = { width: window.innerWidth, height: window.innerHeight }
		await page.viewport(WIDE_MAP_SIZE_PX, WIDE_MAP_SIZE_PX)
		onTestFinished(async () => page.viewport(originalSize.width, originalSize.height))
		const { onclick, canvas } = await renderMap(WIDE_MAP_SIZE_PX)

		await userEvent.dragAndDrop(canvas, canvas, {
			sourcePosition: { x: 60, y: 60 },
			targetPosition: { x: 72, y: 60 },
		})

		expect(onclick).not.toHaveBeenCalled()
	})
})
