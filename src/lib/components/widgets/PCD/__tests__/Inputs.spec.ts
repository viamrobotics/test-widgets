import type { Vector3Tuple } from 'three'

import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import Subject from '../Inputs.svelte'

let user: ReturnType<typeof userEvent.setup>

beforeEach(() => {
	user = userEvent.setup()
})

describe('<Inputs>', () => {
	it('shows the point size and up axis it is given', () => {
		const pointSize = 0.02
		const up: Vector3Tuple = [0, 0, 1]

		render(Subject, {
			up,
			pointSize,
		})

		expect(screen.getByRole('spinbutton', { name: /point size/iu })).toHaveValue(pointSize)
		expect(screen.getByRole('combobox', { name: 'Up axis' })).toHaveTextContent('+z')
	})

	it('binds the point size the user types', async () => {
		const bound = { pointSize: 0.02 }
		render(Subject, {
			up: [0, 0, 1],
			get pointSize() {
				return bound.pointSize
			},
			set pointSize(next: number) {
				bound.pointSize = next
			},
		})

		const sizeInput = screen.getByRole('spinbutton', { name: /point size/iu })
		await user.clear(sizeInput)
		await user.type(sizeInput, '1')
		await user.tab()

		expect(bound.pointSize).toBe(1)
	})

	it.each<{ axis: string; from: Vector3Tuple; vector: Vector3Tuple }>([
		{ axis: '+y', from: [0, 0, 1], vector: [0, 1, 0] },
		{ axis: '-y', from: [0, 0, 1], vector: [0, -1, 0] },
		{ axis: '+z', from: [0, 1, 0], vector: [0, 0, 1] },
		{ axis: '-z', from: [0, 0, 1], vector: [0, 0, -1] },
		{ axis: '+x', from: [0, 0, 1], vector: [1, 0, 0] },
		{ axis: '-x', from: [0, 0, 1], vector: [-1, 0, 0] },
	])('binds $axis the user picks as the vector $vector', async ({ axis, from, vector }) => {
		const bound = { up: from }
		render(Subject, {
			get up() {
				return bound.up
			},
			set up(next: Vector3Tuple) {
				bound.up = next
			},
			pointSize: 0.02,
		})

		await user.click(screen.getByRole('combobox', { name: 'Up axis' }))
		await user.click(await screen.findByRole('option', { name: axis }))

		expect(bound.up).toEqual(vector)
	})

	it('follows the point size its parent gives it', async () => {
		const { rerender } = render(Subject, {
			up: [0, 0, 1],
			pointSize: 0.02,
		})

		await rerender({ pointSize: 0.5 })

		expect(screen.getByRole('spinbutton', { name: /point size/iu })).toHaveValue(0.5)
	})

	it('follows the up axis its parent gives it', async () => {
		const { rerender } = render(Subject, {
			up: [0, 0, 1],
			pointSize: 0.02,
		})

		await rerender({ up: [-1, 0, 0] })

		expect(screen.getByRole('combobox', { name: 'Up axis' })).toHaveTextContent('-x')
	})

	it('shows no up axis selected for a vector that is not one of the six axes', () => {
		render(Subject, {
			up: [1, 1, 0],
			pointSize: 0.02,
		})

		expect(screen.getByRole('combobox', { name: 'Up axis' }).textContent).not.toMatch(/[+-][xyz]/u)
	})

	it.each([
		{ name: 'does not bind a zero point size, which the visualizer reads as unset', typed: '0' },
		{ name: 'does not bind a negative point size', typed: '-3' },
	])('$name', async ({ typed }) => {
		const bound = { pointSize: 0.02 }

		render(Subject, {
			up: [0, 0, 1],
			get pointSize() {
				return bound.pointSize
			},
			set pointSize(next: number) {
				bound.pointSize = next
			},
		})

		const sizeInput = screen.getByRole('spinbutton', { name: /point size/iu })
		await user.clear(sizeInput)
		await user.type(sizeInput, typed)
		await user.tab()

		expect(bound.pointSize).toBe(0.02)
		expect(sizeInput).toHaveValue(0.02)
	})

	it('says points stop growing at 32 screen pixels', () => {
		render(Subject, {
			up: [0, 0, 1],
			pointSize: 0.02,
		})

		expect(screen.getByRole('spinbutton', { name: /point size/iu })).toHaveAccessibleDescription(
			'Points stop growing at 32 screen pixels.'
		)

		expect(screen.getByRole('button', { name: 'About Point size' })).toBeInTheDocument()
	})

	it('names the panel View as a group', () => {
		render(Subject, {
			up: [0, 0, 1],
			pointSize: 0.02,
		})

		const panel = screen.getByRole('group', { name: 'View' })
		expect(within(panel).getByRole('spinbutton', { name: /point size/iu })).toBeInTheDocument()
		expect(within(panel).getByRole('combobox', { name: 'Up axis' })).toBeInTheDocument()
	})
})
