import type { Vector3 } from '@viamrobotics/sdk'
import type { ComponentProps } from 'svelte'

import '../../../../../app.css'

import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../SetVelocity.svelte'

describe('Base SetVelocity', () => {
	let user: ReturnType<typeof userEvent.setup>
	let setVelocity: (linear: Vector3, angular: Vector3) => void

	beforeEach(() => {
		user = userEvent.setup()
		setVelocity = vi.fn()
	})

	const replaceValue = async (input: HTMLElement, text: string) => {
		await user.clear(input)
		await user.type(input, text)
	}

	const renderSubject = (props: Partial<ComponentProps<typeof Subject>>) =>
		render(Subject, {
			setVelocity,
			...props,
		})

	const setVector = async (group: RegExp, x: string, y: string, z: string) => {
		const fields = within(screen.getByRole('group', { name: group }))
		await replaceValue(fields.getByRole('spinbutton', { name: /^X/u }), x)
		await replaceValue(fields.getByRole('spinbutton', { name: /^Y/u }), y)
		await replaceValue(fields.getByRole('spinbutton', { name: /^Z/u }), z)
	}

	const execute = () => screen.getByRole('button', { name: /execute/iu })

	it('sends the default vectors when Execute is clicked untouched', async () => {
		renderSubject({})

		await user.click(execute())

		expect(setVelocity).toHaveBeenCalledWith({ x: 0, y: 50, z: 0 }, { x: 0, y: 0, z: 15 })
	})

	it('calls setVelocity with the correct vectors when Execute button is clicked', async () => {
		renderSubject({})
		await setVector(/^linear/iu, '10', '20', '30')
		await setVector(/^angular/iu, '5', '10', '15')

		await user.click(execute())

		expect(setVelocity).toHaveBeenCalledWith({ x: 10, y: 20, z: 30 }, { x: 5, y: 10, z: 15 })
	})

	it('sends a negative value typed into a cleared axis', async () => {
		renderSubject({})
		const linear = screen.getByRole('group', { name: /^linear/iu })

		await replaceValue(within(linear).getByRole('spinbutton', { name: /^Y/u }), '-25')
		await user.click(execute())

		expect(setVelocity).toHaveBeenCalledWith({ x: 0, y: -25, z: 0 }, { x: 0, y: 0, z: 15 })
	})

	it('sends the last number for an axis that was cleared and left empty', async () => {
		renderSubject({})
		const linear = screen.getByRole('group', { name: /^linear/iu })

		await user.clear(within(linear).getByRole('spinbutton', { name: /^Y/u }))
		await user.click(execute())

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

		await user.click(execute())

		expect(execute()).toBeDisabled()
		expect(execute()).not.toHaveAttribute('disabled')
		expect(execute()).not.toHaveAttribute('aria-busy')
		expect(execute()).toHaveAccessibleDescription('Wait for the base to finish its current move.')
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
		host.style.width = '270px'

		for (const name of ['Linear', 'Angular']) {
			for (const axis of ['X', 'Y', 'Z']) {
				await replaceValue(
					within(screen.getByRole('group', { name })).getByRole('spinbutton', {
						name: new RegExp(`^${axis}`, 'u'),
					}),
					'-1000'
				)
			}
		}

		const fields = screen.getAllByRole('spinbutton')
		expect(fields).toHaveLength(6)
		for (const field of fields) {
			expect(field.scrollWidth, `${field.getAttribute('aria-label')} text`).toBeLessThanOrEqual(
				field.clientWidth
			)
			const frame = field.closest('[data-field-state], .input-group') ?? field.parentElement
			if (!(frame instanceof HTMLElement)) throw new Error('The field has no frame')
			expect(frame.scrollWidth, 'frame').toBeLessThanOrEqual(frame.clientWidth)
		}
		expect(screen.getAllByText('mm/s')).toHaveLength(3)
		expect(screen.getAllByText('°/s')).toHaveLength(3)
	})
})
