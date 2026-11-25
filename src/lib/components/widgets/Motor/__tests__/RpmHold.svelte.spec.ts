import type { ComponentProps } from 'svelte'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../RpmHold.svelte'

const EMPTY_REASON = "Enter an RPM from 0 up to the motor's limit to hold."
const BUSY_REASON = 'Wait for the motor move in flight to finish.'

describe('Motor RpmHold', () => {
	let user: ReturnType<typeof userEvent.setup>
	let setRPM: (rpm: number) => void
	let onRelease: () => void

	beforeEach(() => {
		user = userEvent.setup()
		setRPM = vi.fn()
		onRelease = vi.fn()
	})

	const renderSubject = (props: Partial<ComponentProps<typeof Subject>> = {}) =>
		render(Subject, { setRPM, onRelease, ...props })

	const forward = () => screen.getByRole('button', { name: /forward/iu })
	const backward = () => screen.getByRole('button', { name: /backward/iu })
	const rpmField = () => screen.getByRole('spinbutton', { name: /rpm/iu })

	const buttons = [
		{ name: 'forward', find: forward },
		{ name: 'backward', find: backward },
	]

	const press = async (find: () => HTMLElement) => {
		await user.pointer({ target: find(), keys: '[MouseLeft>]' })
	}

	it('sends the RPM while Forward is held', async () => {
		renderSubject()

		await press(forward)

		expect(setRPM).toHaveBeenCalledExactlyOnceWith(10)
	})

	it('sends the negative RPM while Backward is held', async () => {
		renderSubject()

		await press(backward)

		expect(setRPM).toHaveBeenCalledExactlyOnceWith(-10)
	})

	it('reports a release when the hold ends', async () => {
		renderSubject()
		await press(forward)

		await user.pointer({ keys: '[/MouseLeft]' })

		expect(onRelease).toHaveBeenCalledOnce()
	})

	describe('with an empty RPM', () => {
		beforeEach(() => {
			renderSubject()
		})

		it('explains the empty RPM under the field', async () => {
			await user.clear(rpmField())

			expect(screen.getByText('Enter an RPM of 0 or more.')).toBeVisible()
			expect(rpmField()).toHaveAccessibleDescription(
				expect.stringContaining('Enter an RPM of 0 or more.')
			)
		})

		it.each(buttons)('holds back the $name button with the reason on focus', async ({ find }) => {
			await user.clear(rpmField())

			find().focus()

			expect(find()).toBeDisabled()
			expect(find()).not.toHaveAttribute('disabled')
			expect(find()).toHaveAccessibleDescription(expect.stringContaining(EMPTY_REASON))
		})

		it.each(buttons)('sends no RPM when the $name button is pressed', async ({ find }) => {
			await user.clear(rpmField())

			await press(find)

			expect(setRPM).not.toHaveBeenCalled()
		})
	})

	it.each(buttons)('holds back the $name button while another call is in flight', ({ find }) => {
		renderSubject({ isBusy: true })

		find().focus()

		expect(find()).toBeDisabled()
		expect(find()).toHaveAccessibleDescription(expect.stringContaining(BUSY_REASON))
	})
})
