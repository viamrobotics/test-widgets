import '../../../../../app.css'
import { render, screen, within } from '@testing-library/svelte'
import { Vector3 } from '@viamrobotics/sdk'
import { describe, expect, it, onTestFinished } from 'vitest'

import Subject from '../Vector3.svelte'

const without = <T extends object>(value: T, key: keyof T): T => {
	const copy = { ...value }
	Reflect.deleteProperty(copy, key)
	return copy
}

const ROW_FROM_PX = 380

const WIDEST = { data: new Vector3({ x: -1234.56, y: -1234.56, z: -1234.56 }), unit: 'm/s²' }

const renderAtWidth = (width: number) => {
	const target = document.createElement('div')
	document.body.append(target)
	onTestFinished(() => {
		target.remove()
	})
	target.style.width = `${width}px`
	render(Subject, { props: WIDEST, target })
}

const axisBoxes = () => ['X', 'Y', 'Z'].map((axis) => screen.getByRole('group', { name: axis }))

describe('MovementSensor Vector3', () => {
	it('puts the unit on every component it shows', () => {
		render(Subject, { props: { data: new Vector3({ x: 1, y: 2, z: 3 }), unit: 'm/s' } })

		expect(screen.getByRole('group', { name: 'X' })).toHaveTextContent('1.00 m/s')
		expect(screen.getByRole('group', { name: 'Y' })).toHaveTextContent('2.00 m/s')
		expect(screen.getByRole('group', { name: 'Z' })).toHaveTextContent('3.00 m/s')
	})

	it('shows no unit when none is given', () => {
		render(Subject, { props: { data: new Vector3({ x: 1, y: 2, z: 3 }) } })

		expect(screen.getByRole('group', { name: 'X' })).toHaveTextContent('1.00')
	})

	it('reads a missing component as a dash with no unit', () => {
		render(Subject, {
			props: { data: without(new Vector3({ x: 1, y: 2, z: 3 }), 'y'), unit: 'm/s' },
		})

		expect(screen.getByRole('group', { name: 'Y' })).toHaveTextContent('-')
		expect(screen.getByRole('group', { name: 'X' })).toHaveTextContent('1.00 m/s')
	})

	it('keeps three eight-character values whole side by side from 23.75rem', async () => {
		renderAtWidth(ROW_FROM_PX)
		await document.fonts.ready

		const boxes = axisBoxes()
		const cutValues = boxes
			.map((box) => within(box).getByText('-1234.56'))
			.filter((value) => value.scrollWidth > value.clientWidth)
		expect(
			boxes.map((box) => box.getBoundingClientRect().top),
			'one row at the 23.75rem cutoff'
		).toEqual([0, 0, 0].map(() => boxes[0].getBoundingClientRect().top))
		expect(cutValues, 'values cut short at the 23.75rem cutoff').toEqual([])
	})

	it('stacks the boxes one a line below 23.75rem', async () => {
		renderAtWidth(ROW_FROM_PX - 1)
		await document.fonts.ready

		const [x, y, z] = axisBoxes().map((box) => box.getBoundingClientRect().top)
		expect([y > x, z > y], 'each box below the one before, 1 px under the 23.75rem cutoff').toEqual(
			[true, true]
		)
	})
})
