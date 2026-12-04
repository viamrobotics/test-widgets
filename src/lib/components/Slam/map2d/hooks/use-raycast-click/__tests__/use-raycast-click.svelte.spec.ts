import { cleanup, render } from '@threlte/test'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Scene from '../../../Scene.svelte'

const renderScene = () => {
	const onClick = vi.fn()
	const { canvas, context } = render(Scene, {
		helpers: false,
		pointcloud: undefined,
		destination: undefined,
		onClick,
	})
	const target = context.renderer.domElement
	vi.spyOn(context.dom, 'setPointerCapture').mockImplementation(() => {})
	target.style.width = '100px'
	target.style.height = '100px'
	expect(target, 'the hook listens on the canvas the renderer draws to').toBe(canvas)
	return { onClick, target }
}

const press = (target: HTMLCanvasElement, clientX: number, clientY: number) => {
	target.dispatchEvent(new PointerEvent('pointerdown', { clientX, clientY, bubbles: true }))
}

const release = (target: HTMLCanvasElement, clientX: number, clientY: number) => {
	target.dispatchEvent(new MouseEvent('click', { clientX, clientY, bubbles: true }))
}

describe('useRaycastClick', () => {
	beforeEach(() => cleanup())

	it('reports a click that ends where the pointer went down', () => {
		const { onClick, target } = renderScene()
		const { left, top } = target.getBoundingClientRect()

		press(target, left + 50, top + 50)
		release(target, left + 50, top + 50)

		expect(onClick).toHaveBeenCalledOnce()
	})

	it('reports a click that ends a pixel away from where the pointer went down', () => {
		const { onClick, target } = renderScene()
		const { left, top } = target.getBoundingClientRect()

		press(target, left + 50, top + 50)
		release(target, left + 51, top + 50)

		expect(onClick).toHaveBeenCalledOnce()
	})

	it('reports nothing for a drag that ends far from where the pointer went down', () => {
		const { onClick, target } = renderScene()
		const { left, top } = target.getBoundingClientRect()

		press(target, left + 10, top + 10)
		release(target, left + 90, top + 90)

		expect(onClick).not.toHaveBeenCalled()
	})
})
