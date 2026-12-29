import '../../../../../app.css'
import { render, screen, within } from '@testing-library/svelte'
import { Orientation } from '@viamrobotics/sdk'
import { describe, expect, it, onTestFinished } from 'vitest'

import Subject from '../Orientation.svelte'

const ROW_FROM_PX = 344

const axes = ['OX', 'OY', 'OZ', 'θ']

function renderAtWidth(width: number) {
	const target = document.createElement('div')
	document.body.append(target)
	onTestFinished(() => {
		target.remove()
	})

	target.style.width = `${width}px`
	render(Subject, {
		props: { data: new Orientation({ oX: -0.71, oY: -0.71, oZ: -0.71, theta: -179.99 }) },
		target,
	})
}

function axisBoxes() {
	return axes.map((axis) => screen.getByRole('group', { name: axis }))
}

describe('MovementSensor Orientation', () => {
	it('keeps the four widest values whole side by side from 21.5rem', async () => {
		renderAtWidth(ROW_FROM_PX)
		await document.fonts.ready

		const boxes = axisBoxes()
		const cutValues = boxes
			.map((box) => within(box).getByText(/^-/u))
			.filter((value) => value.scrollWidth > value.clientWidth)

		expect(
			boxes.map((box) => box.getBoundingClientRect().top),
			'one row at the 21.5rem cutoff'
		).toEqual(axes.map(() => boxes[0].getBoundingClientRect().top))

		expect(cutValues, 'values cut short at the 21.5rem cutoff').toEqual([])
	})

	it('puts θ on its own full-width row below 21.5rem', async () => {
		renderAtWidth(ROW_FROM_PX - 1)
		await document.fonts.ready

		const [x, y, z, theta] = axisBoxes().map((box) => box.getBoundingClientRect())
		if (x === undefined || y === undefined || z === undefined || theta === undefined) {
			throw new Error('An axis box is missing')
		}

		expect([y.top, z.top], 'the three axes share a row').toEqual([x.top, x.top])
		expect(theta.top, 'θ below them').toBeGreaterThan(x.top)
		expect(theta.width, 'θ spans the row').toBeGreaterThan(2 * x.width)
	})
})
