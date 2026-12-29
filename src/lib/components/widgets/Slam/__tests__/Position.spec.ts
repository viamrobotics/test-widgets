import type { ComponentProps } from 'svelte'

import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { SlamPosition } from '@viamrobotics/sdk'
import { beforeEach, describe, expect, it } from 'vitest'

import Subject from '../Position.svelte'
import { emptyPosition, position } from './fixtures/position.ts'

let user: ReturnType<typeof userEvent.setup>

function poseOf(pose: Partial<NonNullable<SlamPosition['pose']>>) {
	return new SlamPosition({ pose: { x: 0, y: 0, z: 0, oX: 0, oY: 0, oZ: 0, theta: 0, ...pose } })
}

function readouts(groupName: string, labels: string[]) {
	const group = within(screen.getByRole('group', { name: groupName }))

	return Object.fromEntries(
		labels.map((label) => [
			label,
			group.getByRole('group', { name: label }).textContent.replaceAll(/\s+/gu, ' ').trim(),
		])
	)
}

function positionReadouts() {
	return readouts('Current position (mm)', ['X', 'Y', 'Z'])
}

function orientationReadouts() {
	return readouts('Current orientation', ['OX', 'OY', 'OZ', 'θ'])
}

function renderSubject(props: Partial<ComponentProps<typeof Subject>>) {
	render(Subject, {
		position,
		...props,
	})
}

beforeEach(() => {
	user = userEvent.setup()
})

describe('Slam position', () => {
	it('reads the position in millimeters, as the method returns it', () => {
		renderSubject({})

		expect(positionReadouts()).toEqual({ X: '1234.00', Y: '2345.00', Z: '3456.00' })
	})

	it('reads the orientation vector with no unit and theta in degrees', () => {
		renderSubject({})

		expect(orientationReadouts()).toEqual({
			OX: '4.0000',
			OY: '5.0000',
			OZ: '6.0000',
			θ: '7.00 °',
		})
	})

	it('rounds the position to two digits, the vector to four, and theta to two', () => {
		renderSubject({
			position: poseOf({ x: 1.234_56, oX: 0.707_149, oZ: 0.7071, theta: 42.3 }),
		})

		expect(positionReadouts()).toMatchObject({ X: '1.23' })
		expect(orientationReadouts()).toEqual({
			OX: '0.7071',
			OY: '0.0000',
			OZ: '0.7071',
			θ: '42.30 °',
		})
	})

	it.each([
		{ situation: 'before the first reply', value: undefined },
		{ situation: 'when there is no pose', value: emptyPosition },
	])('reads a dash in all seven cells $situation', ({ value }) => {
		renderSubject({ position: value })

		expect(positionReadouts()).toEqual({ X: '-', Y: '-', Z: '-' })
		expect(orientationReadouts()).toEqual({ OX: '-', OY: '-', OZ: '-', θ: '-' })
	})

	it('reads zeros, not dashes, for a pose that is all zero', () => {
		renderSubject({ position: poseOf({}) })

		expect(positionReadouts()).toEqual({ X: '0.00', Y: '0.00', Z: '0.00' })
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
