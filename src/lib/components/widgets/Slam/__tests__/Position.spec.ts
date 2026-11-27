import type { ComponentProps } from 'svelte'

import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { SlamPosition } from '@viamrobotics/sdk'
import { beforeEach, describe, expect, it } from 'vitest'

import { emptyPosition, position } from '../__fixtures__/position.ts'
import Subject from '../Position.svelte'

const poseOf = (pose: Partial<NonNullable<SlamPosition['pose']>>) =>
	new SlamPosition({ pose: { x: 0, y: 0, z: 0, oX: 0, oY: 0, oZ: 0, theta: 0, ...pose } })

const readouts = (groupName: string) => {
	const group = within(screen.getByRole('group', { name: groupName }))
	const labels = group.getAllByRole('term').map((term) => term.textContent.trim())
	const values = group
		.getAllByRole('definition')
		.map((definition) => definition.textContent.replaceAll(/\s+/gu, ' ').trim())
	return Object.fromEntries(labels.map((label, index) => [label, values[index]]))
}

describe('Slam position', () => {
	let user: ReturnType<typeof userEvent.setup>

	beforeEach(() => {
		user = userEvent.setup()
	})

	const renderSubject = (props: Partial<ComponentProps<typeof Subject>>) =>
		render(Subject, {
			position,
			...props,
		})

	it('reads the position in millimeters, as the method returns it', () => {
		renderSubject({})

		expect(readouts('Current position')).toEqual({
			x: '1234.00 mm',
			y: '2345.00 mm',
			z: '3456.00 mm',
		})
	})

	it('reads the orientation vector with no unit and theta in degrees', () => {
		renderSubject({})

		expect(readouts('Current orientation')).toEqual({
			x: '4.0000',
			y: '5.0000',
			z: '6.0000',
			θ: '7.00 °',
		})
	})

	it('rounds the position to two digits, the vector to four, and theta to two', () => {
		renderSubject({
			position: poseOf({ x: 1.234_56, oX: 0.707_149, oZ: 0.7071, theta: 42.3 }),
		})

		expect(readouts('Current position')).toMatchObject({ x: '1.23 mm' })
		expect(readouts('Current orientation')).toEqual({
			x: '0.7071',
			y: '0.0000',
			z: '0.7071',
			θ: '42.30 °',
		})
	})

	it('reads a double dash in all seven rows when there is no pose', () => {
		renderSubject({ position: emptyPosition })

		expect(readouts('Current position')).toEqual({ x: '––', y: '––', z: '––' })
		expect(readouts('Current orientation')).toEqual({ x: '––', y: '––', z: '––', θ: '––' })
	})

	it('reads zeros, not dashes, for a pose that is all zero', () => {
		renderSubject({ position: poseOf({}) })

		expect(readouts('Current position')).toEqual({
			x: '0.00 mm',
			y: '0.00 mm',
			z: '0.00 mm',
		})
	})

	it('holds Copy back with a reason and writes nothing while there is no pose', async () => {
		renderSubject({ position: emptyPosition })

		const copyButton = screen.getByRole('button', { name: /copy/iu })

		expect(copyButton).toBeDisabled()
		expect(copyButton).not.toHaveAttribute('disabled')
		expect(copyButton).not.toHaveAttribute('aria-busy')
		expect(copyButton).toHaveAccessibleDescription('There is no pose to copy.')

		await globalThis.navigator.clipboard.writeText('')
		await user.click(copyButton)

		expect(await globalThis.navigator.clipboard.readText()).toBe('')
	})

	it('copies the pose the method returned, with nothing converted', async () => {
		renderSubject({})
		await globalThis.navigator.clipboard.writeText('')

		await user.click(screen.getByRole('button', { name: /copy/iu }))

		expect(JSON.parse(await globalThis.navigator.clipboard.readText())).toEqual({
			x: 1234,
			y: 2345,
			z: 3456,
			oX: 4,
			oY: 5,
			oZ: 6,
			theta: 7,
		})
	})
})
