import '../../../../../app.css'
import { render, screen } from '@testing-library/svelte'
import { Vector3 } from '@viamrobotics/sdk'
import { describe, expect, it, onTestFinished } from 'vitest'

import Subject from '../Vector3.svelte'
import { without } from './fixtures/without-key'

function axisBoxes() {
	return ['X', 'Y', 'Z'].map((axis) => screen.getByRole('group', { name: axis }))
}

describe('MovementSensor Vector3', () => {
	it('reads a missing component as a dash', () => {
		render(Subject, { props: { data: without(new Vector3({ x: 1, y: 2, z: 3 }), 'y') } })

		expect(screen.getByRole('group', { name: 'Y' })).toHaveTextContent('-')
		expect(screen.getByRole('group', { name: 'X' })).toHaveTextContent('1.00')
	})

	it('draws the three columns in one row in a narrow widget', async () => {
		const target = document.createElement('div')
		document.body.append(target)
		onTestFinished(() => {
			target.remove()
		})

		target.style.width = '200px'
		render(Subject, { props: { data: undefined }, target })
		await document.fonts.ready

		const [x, y, z] = axisBoxes().map((box) => box.getBoundingClientRect().top)
		expect([y, z]).toEqual([x, x])
	})
})
