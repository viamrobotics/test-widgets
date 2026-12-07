import type { Vector3 } from '@viamrobotics/sdk'
import type { ComponentProps } from 'svelte'

import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { expectHeldBack } from '#lib/components/__tests__/fixtures/expect-held-back.js'
import { executeButton } from '#lib/components/__tests__/fixtures/locators.js'
import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest'

import Subject from '../SetPower.svelte'

let user: ReturnType<typeof userEvent.setup>
let setPower: Mock<(linear: Vector3, angular: Vector3) => void>

async function replaceValue(input: HTMLElement, text: string) {
	await user.clear(input)
	await user.type(input, text)
}

function renderSubject(props: Partial<ComponentProps<typeof Subject>>) {
	render(Subject, {
		setPower,
		...props,
	})
}

async function setVector(group: RegExp, x: string, y: string, z: string) {
	const fields = within(screen.getByRole('group', { name: group }))
	await replaceValue(fields.getByRole('spinbutton', { name: /^X/u }), x)
	await replaceValue(fields.getByRole('spinbutton', { name: /^Y/u }), y)
	await replaceValue(fields.getByRole('spinbutton', { name: /^Z/u }), z)
}

function sentVectors() {
	const call = setPower.mock.lastCall
	if (!call) throw new Error('setPower was never called')
	return call
}

function field(group: string, axis: string) {
	return within(screen.getByRole('group', { name: group })).getByRole('spinbutton', {
		name: new RegExp(`^${axis}`, 'u'),
	})
}

describe('Base SetPower', () => {
	beforeEach(() => {
		user = userEvent.setup()
		setPower = vi.fn<(linear: Vector3, angular: Vector3) => void>()
	})

	it('sends the default vectors when Execute is clicked untouched', async () => {
		renderSubject({})

		await user.click(executeButton())

		expect(setPower).toHaveBeenCalledWith({ x: 0.5, y: 0, z: 0 }, { x: 0, y: 0, z: 0.75 })
	})

	it('calls setPower with the correct vectors when Execute button is clicked', async () => {
		renderSubject({})
		await setVector(/^linear/iu, '0.3', '0.2', '0.1')
		await setVector(/^angular/iu, '0.4', '-0.5', '1')

		await user.click(executeButton())

		expect(setPower).toHaveBeenCalledWith({ x: 0.3, y: 0.2, z: 0.1 }, { x: 0.4, y: -0.5, z: 1 })
	})

	it('holds Execute back while another call moves the base, and says why', async () => {
		renderSubject({ isBusy: true })

		await user.click(executeButton())

		expectHeldBack(executeButton(), 'Wait for the base to finish its current move.')
		expect(setPower).not.toHaveBeenCalled()
	})

	describe.each<[axis: 'Linear' | 'Angular', index: 0 | 1]>([
		['Linear', 0],
		['Angular', 1],
	])('%s power', (name, index) => {
		it.each<[axisLabel: string, axis: 'x' | 'y' | 'z', typedText: string, expected: number]>([
			['X', 'x', '2', 1],
			['X', 'x', '-3', -1],
			['Y', 'y', '-3', -1],
			['Y', 'y', '2', 1],
			['Z', 'z', '1.5', 1],
			['Z', 'z', '-1.5', -1],
		])('clamps a typed %s of %s to %s', async (axis, key, typed, sent) => {
			renderSubject({})

			await replaceValue(field(name, axis), typed)
			await user.click(executeButton())

			expect(sentVectors()[index][key]).toBe(sent)
		})

		it.each<[axisLabel: string, axis: 'x' | 'y' | 'z']>([
			['X', 'x'],
			['Y', 'y'],
			['Z', 'z'],
		])('steps %s by 0.05 on the up arrow key', async (axis, key) => {
			renderSubject({})
			await replaceValue(field(name, axis), '0')

			await user.keyboard('{ArrowUp}')
			await user.click(executeButton())

			expect(sentVectors()[index][key]).toBe(0.05)
		})

		it.each(['X', 'Y', 'Z'])(
			'shows an error under %s while its value is out of range',
			async (axis) => {
				renderSubject({})
				await user.clear(field(name, axis))

				await user.type(field(name, axis), '2')

				expect(field(name, axis)).toHaveAttribute('aria-invalid', 'true')
				expect(field(name, axis)).toHaveAccessibleDescription('Enter -1 to 1.')
			}
		)

		it('clears the error once the value is back in range', async () => {
			renderSubject({})
			await replaceValue(field(name, 'X'), '2')
			expect(field(name, 'X')).toHaveAttribute('aria-invalid', 'true')

			await replaceValue(field(name, 'X'), '0.5')

			expect(field(name, 'X')).not.toHaveAttribute('aria-invalid', 'true')
			expect(field(name, 'X')).not.toHaveAccessibleDescription('Enter -1 to 1.')
		})

		it('clears the error when the field loses focus', async () => {
			renderSubject({})
			await replaceValue(field(name, 'Y'), '5')

			await user.tab()

			expect(field(name, 'Y')).not.toHaveAttribute('aria-invalid', 'true')
			expect(field(name, 'Y')).toHaveValue(1)
		})
	})
})
