import '../../../../../app.css'

import { render } from '@testing-library/svelte'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import SlamMap2D from '../index.svelte'

const MAP_SIZE_PX = 300

async function renderMap() {
	const onclick = vi.fn()
	const { container } = render(SlamMap2D, { onclick, legendOpen: false })
	container.style.width = `${MAP_SIZE_PX}px`
	container.style.height = `${MAP_SIZE_PX}px`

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
})
