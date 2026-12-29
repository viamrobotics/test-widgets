import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import {
	Capsule,
	GeometriesInFrame,
	Geometry,
	Pose,
	RectangularPrism,
	Sphere,
	Vector3,
} from '@viamrobotics/sdk'
import { describe, expect, it } from 'vitest'

import '../../../../../app.css'
import Subject from '../GeometryDetails.svelte'

const crate = new Geometry({
	label: 'crate',
	center: new Pose({ x: 250.5, y: 10, z: 20, theta: 45 }),
	geometryType: {
		case: 'box',
		value: new RectangularPrism({ dimsMm: new Vector3({ x: 1200, y: 800, z: 600 }) }),
	},
})

const ball = new Geometry({
	label: 'ball',
	geometryType: { case: 'sphere', value: new Sphere({ radiusMm: 40 }) },
})

const pill = new Geometry({
	label: 'pill',
	geometryType: { case: 'capsule', value: new Capsule({ radiusMm: 5, lengthMm: 30 }) },
})

function framed(geometries: Geometry[], referenceFrame = '') {
	return new GeometriesInFrame({ referenceFrame, geometries })
}

function readoutIn(groupName: string, tag: string) {
	return within(screen.getByRole('group', { name: groupName })).getByRole('group', { name: tag })
}

describe('<GeometryDetails>', () => {
	it('names each geometry by its label and shape', () => {
		render(Subject, { geometries: framed([crate, ball]) })

		expect(screen.getByRole('button', { name: 'crate (box)' })).toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'ball (sphere)' })).toBeInTheDocument()
	})

	it('names a geometry with no label by its shape and place', () => {
		const unlabeled = new Geometry({
			geometryType: { case: 'sphere', value: new Sphere({ radiusMm: 1 }) },
		})

		render(Subject, { geometries: framed([ball, unlabeled]) })

		expect(screen.getByRole('button', { name: 'sphere 1' })).toBeInTheDocument()
	})

	it('opens the first geometry and leaves the others closed', () => {
		render(Subject, { geometries: framed([crate, ball]) })

		expect(screen.getByRole('button', { name: 'crate (box)' })).toHaveAttribute(
			'aria-expanded',
			'true'
		)

		expect(screen.getByRole('button', { name: 'ball (sphere)' })).toHaveAttribute(
			'aria-expanded',
			'false'
		)
	})

	it('opens a closed geometry when its folder is pressed', async () => {
		render(Subject, { geometries: framed([crate, ball]) })

		await userEvent.click(screen.getByRole('button', { name: 'ball (sphere)' }))

		expect(screen.getByRole('button', { name: 'ball (sphere)' })).toHaveAttribute(
			'aria-expanded',
			'true'
		)
	})

	it('shows a box in millimeters along X, Y and Z', () => {
		render(Subject, { geometries: framed([crate]) })

		expect(readoutIn('Dimensions (mm)', 'X')).toHaveTextContent('1200.000')
		expect(readoutIn('Dimensions (mm)', 'Y')).toHaveTextContent('800.000')
		expect(readoutIn('Dimensions (mm)', 'Z')).toHaveTextContent('600.000')
	})

	it('shows a dash for a box with no dimensions', () => {
		const bare = new Geometry({
			label: 'bare',
			geometryType: { case: 'box', value: new RectangularPrism() },
		})

		render(Subject, { geometries: framed([bare]) })

		expect(readoutIn('Dimensions (mm)', 'X')).toHaveTextContent('-')
	})

	it('shows a sphere by its radius', () => {
		render(Subject, { geometries: framed([ball]) })

		expect(readoutIn('Radius (mm)', 'R')).toHaveTextContent('40.000')
	})

	it('shows a capsule by its radius and length', () => {
		render(Subject, { geometries: framed([pill]) })

		expect(readoutIn('Capsule (mm)', 'Radius')).toHaveTextContent('5.000')
		expect(readoutIn('Capsule (mm)', 'Length')).toHaveTextContent('30.000')
	})

	it('shows the position of a geometry that has a center', () => {
		render(Subject, { geometries: framed([crate]) })

		expect(readoutIn('Position (mm)', 'X')).toHaveTextContent('250.500')
		expect(readoutIn('Position (mm)', 'Y')).toHaveTextContent('10.000')
		expect(readoutIn('Position (mm)', 'Z')).toHaveTextContent('20.000')
	})

	it('shows the rotation of a geometry that has a center, in degrees', () => {
		render(Subject, { geometries: framed([crate]) })

		expect(readoutIn('Rotation (°)', 'θ')).toHaveTextContent('45.000')
	})

	it('shows no position or rotation for a geometry with no center', () => {
		render(Subject, { geometries: framed([ball]) })

		expect(screen.queryByRole('group', { name: 'Position (mm)' })).not.toBeInTheDocument()
		expect(screen.queryByRole('group', { name: 'Rotation (°)' })).not.toBeInTheDocument()
	})

	it('shows the reference frame the geometries are in', () => {
		render(Subject, { geometries: framed([ball], 'world') })

		expect(screen.getByText(/Reference frame:/u)).toHaveTextContent('Reference frame: world')
	})

	it('shows no reference frame when none is named', () => {
		render(Subject, { geometries: framed([ball]) })

		expect(screen.queryByText(/Reference frame:/u)).not.toBeInTheDocument()
	})

	it('shows a wide value whole in each cell of a 302 px widget', async () => {
		const far = new Geometry({
			label: 'far',
			center: new Pose({ x: -412.75, y: -412.75, z: -412.75 }),
			geometryType: { case: 'sphere', value: new Sphere({ radiusMm: 1 }) },
		})

		const { container } = render(Subject, { geometries: framed([far]) })
		container.style.width = '302px'
		await document.fonts.ready

		for (const tag of ['X', 'Y', 'Z']) {
			const value = readoutIn('Position (mm)', tag).firstElementChild
			if (!value) throw new Error(`The ${tag} readout drew no value`)
			expect(value, tag).toHaveTextContent('-412.750')
			expect(value.clientWidth, `${tag} is laid out`).toBeGreaterThan(0)
			expect(value.scrollWidth, `${tag} is not truncated`).toBeLessThanOrEqual(value.clientWidth)
		}
	})
})
