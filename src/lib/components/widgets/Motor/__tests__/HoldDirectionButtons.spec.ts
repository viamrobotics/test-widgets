import type { ComponentProps } from 'svelte'

import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../HoldDirectionButtons.svelte'

const REASON = 'Wait for the motor move in flight to finish.'

describe('Motor HoldDirectionButtons', () => {
	let user: ReturnType<typeof userEvent.setup>
	let onPress: (direction: 'forward' | 'backward') => void
	let onRelease: () => void

	beforeEach(() => {
		user = userEvent.setup()
		onPress = vi.fn()
		onRelease = vi.fn()
	})

	const renderSubject = (props: Partial<ComponentProps<typeof Subject>> = {}) =>
		render(Subject, { onPress, onRelease, reason: undefined, ...props })

	const forward = () => screen.getByRole('button', { name: /forward/iu })
	const backward = () => screen.getByRole('button', { name: /backward/iu })

	const buttons = [
		{ name: 'forward', find: forward },
		{ name: 'backward', find: backward },
	]

	const heldBackAttempts = [
		{
			path: 'a pointer press on Forward',
			attempt: async () => {
				await user.pointer({ target: forward(), keys: '[MouseLeft>]' })
				await user.pointer({ keys: '[/MouseLeft]' })
			},
		},
		{
			path: 'a Space press on Backward',
			attempt: async () => {
				backward().focus()
				await user.keyboard('[Space>][/Space]')
			},
		},
	]

	it.each(buttons)('holds back the $name button with the reason as its description', ({ find }) => {
		renderSubject({ reason: REASON })

		expect(find()).toBeDisabled()
		expect(find()).not.toHaveAttribute('disabled')
		expect(find()).not.toHaveAttribute('aria-busy')
		expect(find()).toHaveAccessibleDescription(expect.stringContaining(REASON))
	})

	it.each(buttons)('keeps the $name button focusable while held back', ({ find }) => {
		renderSubject({ reason: REASON })

		find().focus()

		expect(find()).toHaveFocus()
	})

	it.each(heldBackAttempts)('starts no hold from $path while held back', async ({ attempt }) => {
		renderSubject({ reason: REASON })

		await attempt()

		expect(onPress).not.toHaveBeenCalled()
		expect(onRelease).not.toHaveBeenCalled()
	})

	it.each(buttons)(
		'names no reason and the press and hold hint on the $name button while nothing holds it back',
		({ find }) => {
			renderSubject()

			expect(find()).not.toBeDisabled()
			expect(find()).toHaveAccessibleDescription('Press and hold')
		}
	)

	it('holds back the button not held once a reason arrives mid-hold', async () => {
		const { rerender } = renderSubject()
		await user.pointer({ target: forward(), keys: '[MouseLeft>]' })

		await rerender({ reason: REASON })

		expect(onPress).toHaveBeenCalledExactlyOnceWith('forward')
		expect(forward()).not.toBeDisabled()
		expect(backward()).toBeDisabled()
	})

	it('reports the release of the held button when a reason arrives mid-hold', async () => {
		const { rerender } = renderSubject()
		await user.pointer({ target: forward(), keys: '[MouseLeft>]' })
		await rerender({ reason: REASON })

		await user.pointer({ keys: '[/MouseLeft]' })

		expect(onRelease).toHaveBeenCalledOnce()
	})

	it('holds back the released button while the reason stays', async () => {
		const { rerender } = renderSubject()
		await user.pointer({ target: forward(), keys: '[MouseLeft>]' })
		await rerender({ reason: REASON })

		await user.pointer({ keys: '[/MouseLeft]' })

		expect(forward()).toBeDisabled()
	})

	it('ignores a second button pressed during a hold', async () => {
		renderSubject()

		await fireEvent.keyDown(forward(), { key: ' ' })
		await fireEvent.keyDown(backward(), { key: ' ' })

		expect(onPress).toHaveBeenCalledExactlyOnceWith('forward')
	})

	it('does not report a release when the button not held is lifted', async () => {
		renderSubject()
		await fireEvent.keyDown(forward(), { key: ' ' })
		await fireEvent.keyDown(backward(), { key: ' ' })

		await fireEvent.keyUp(backward(), { key: ' ' })

		expect(onRelease).not.toHaveBeenCalled()
	})
})
