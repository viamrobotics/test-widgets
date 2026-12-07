import type { Vector3 } from '@viamrobotics/sdk'
import type { ComponentProps } from 'svelte'

import '../../../../../app.css'

import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { expectHeldBack } from '#lib/components/__tests__/fixtures/expect-held-back.js'
import { executeButton } from '#lib/components/__tests__/fixtures/locators.js'
import { WIDTH_CLASS_PX } from '#lib/widget-size.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../SetVelocity.svelte'

let user: ReturnType<typeof userEvent.setup>
let setVelocity: (linear: Vector3, angular: Vector3) => void

async function replaceValue(input: HTMLElement, text: string) {
	await user.clear(input)
	await user.type(input, text)
}

function renderSubject(props: Partial<ComponentProps<typeof Subject>>) {
	render(Subject, {
		setVelocity,
		...props,
	})
}

async function setVector(group: RegExp, x: string, y: string, z: string) {
	const fields = within(screen.getByRole('group', { name: group }))
	await replaceValue(fields.getByRole('spinbutton', { name: /^X/u }), x)
	await replaceValue(fields.getByRole('spinbutton', { name: /^Y/u }), y)
	await replaceValue(fields.getByRole('spinbutton', { name: /^Z/u }), z)
}

describe('Base SetVelocity', () => {
	beforeEach(() => {
		user = userEvent.setup()
		setVelocity = vi.fn()
	})

	it('sends the default vectors when Execute is clicked untouched', async () => {
		renderSubject({})

		await user.click(executeButton())

		expect(setVelocity).toHaveBeenCalledWith({ x: 0, y: 50, z: 0 }, { x: 0, y: 0, z: 15 })
	})

	it('calls setVelocity with the correct vectors when Execute button is clicked', async () => {
		renderSubject({})
		await setVector(/^linear/iu, '10', '20', '30')
		await setVector(/^angular/iu, '5', '10', '15')

		await user.click(executeButton())

		expect(setVelocity).toHaveBeenCalledWith({ x: 10, y: 20, z: 30 }, { x: 5, y: 10, z: 15 })
	})

	it('sends a negative value typed into a cleared axis', async () => {
		renderSubject({})
		const linear = screen.getByRole('group', { name: /^linear/iu })

		await replaceValue(within(linear).getByRole('spinbutton', { name: /^Y/u }), '-25')
		await user.click(executeButton())

		expect(setVelocity).toHaveBeenCalledWith({ x: 0, y: -25, z: 0 }, { x: 0, y: 0, z: 15 })
	})

	it('sends the last number for an axis that was cleared and left empty', async () => {
		renderSubject({})
		const linear = screen.getByRole('group', { name: /^linear/iu })

		await user.clear(within(linear).getByRole('spinbutton', { name: /^Y/u }))
		await user.click(executeButton())

		expect(setVelocity).toHaveBeenCalledWith({ x: 0, y: 50, z: 0 }, { x: 0, y: 0, z: 15 })
	})

	it('says only Y is used for a wheeled base on the Linear group', () => {
		renderSubject({})

		expect(screen.getByRole('group', { name: 'Linear' })).toHaveAccessibleDescription(
			/Only Y is used for a wheeled base/u
		)
	})

	it('says only Z is used for a wheeled base on the Angular group', () => {
		renderSubject({})

		expect(screen.getByRole('group', { name: 'Angular' })).toHaveAccessibleDescription(
			/Only Z is used for a wheeled base/u
		)
	})

	it('holds Execute back while another call moves the base, and says why', async () => {
		renderSubject({ isBusy: true })

		await user.click(executeButton())

		expectHeldBack(executeButton(), 'Wait for the base to finish its current move.')
		expect(setVelocity).not.toHaveBeenCalled()
	})

	it('draws mm/s on the three linear axes', () => {
		renderSubject({})

		expect(within(screen.getByRole('group', { name: 'Linear' })).getAllByText('mm/s')).toHaveLength(
			3
		)
	})

	it('draws °/s on the three angular axes', () => {
		renderSubject({})

		expect(within(screen.getByRole('group', { name: 'Angular' })).getAllByText('°/s')).toHaveLength(
			3
		)
	})

	it('fits -1000 on every axis in the narrowest class floor', async () => {
		renderSubject({})
		const host = screen.getByRole('group', { name: 'Linear' }).parentElement
		if (!(host instanceof HTMLElement)) throw new Error('The widget rendered no root element')
		host.style.width = `${WIDTH_CLASS_PX.xs}px`
		await setVector(/^linear/iu, '-1000', '-1000', '-1000')
		await setVector(/^angular/iu, '-1000', '-1000', '-1000')
		await document.fonts.ready

		function overflowing() {
			return screen
				.getAllByRole('spinbutton')
				.filter((field) => {
					const frame = field.closest('[data-field-state], .input-group') ?? field.parentElement
					return (
						field.scrollWidth > field.clientWidth ||
						(frame instanceof HTMLElement && frame.scrollWidth > frame.clientWidth)
					)
				})
				.map((field) => field.getAttribute('aria-label'))
		}

		await expect
			.poll(overflowing, {
				message: `fields wider than the ${WIDTH_CLASS_PX.xs} px xs class floor`,
			})
			.toEqual([])
	})
})
