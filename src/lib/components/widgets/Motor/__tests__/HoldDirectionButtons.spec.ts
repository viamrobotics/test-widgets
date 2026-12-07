import type { ComponentProps } from 'svelte'

import { fireEvent, render } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../HoldDirectionButtons.svelte'
import { backward, forward } from './fixtures/direction-buttons.js'

const reason = 'Wait for the motor move in flight to finish.'

let user: ReturnType<typeof userEvent.setup>
let onpress: (direction: 'forward' | 'backward') => void
let onrelease: () => void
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

function renderSubject(props: Partial<ComponentProps<typeof Subject>> = {}) {
	return render(Subject, { onpress, onrelease, reason: undefined, ...props })
}

describe('Motor HoldDirectionButtons', () => {
	beforeEach(() => {
		user = userEvent.setup()
		onpress = vi.fn()
		onrelease = vi.fn()
	})

	it.each(buttons)('holds back the $name button with the reason as its description', ({ find }) => {
		renderSubject({ reason })

		expect(find()).toBeDisabled()
		expect(find()).not.toHaveAttribute('disabled')
		expect(find()).not.toHaveAttribute('aria-busy')
		expect(find()).toHaveAccessibleDescription(expect.stringContaining(reason))
	})

	it.each(buttons)('keeps the $name button focusable while held back', ({ find }) => {
		renderSubject({ reason })

		find().focus()

		expect(find()).toHaveFocus()
	})

	it.each(heldBackAttempts)('starts no hold from $path while held back', async ({ attempt }) => {
		renderSubject({ reason })

		await attempt()

		expect(onpress).not.toHaveBeenCalled()
		expect(onrelease).not.toHaveBeenCalled()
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

		await rerender({ reason })

		expect(onpress).toHaveBeenCalledExactlyOnceWith('forward')
		expect(forward()).not.toBeDisabled()
		expect(backward()).toBeDisabled()
	})

	it('reports the release of the held button when a reason arrives mid-hold', async () => {
		const { rerender } = renderSubject()
		await user.pointer({ target: forward(), keys: '[MouseLeft>]' })
		await rerender({ reason })

		await user.pointer({ keys: '[/MouseLeft]' })

		expect(onrelease).toHaveBeenCalledOnce()
	})

	it('holds back the released button while the reason stays', async () => {
		const { rerender } = renderSubject()
		await user.pointer({ target: forward(), keys: '[MouseLeft>]' })
		await rerender({ reason })

		await user.pointer({ keys: '[/MouseLeft]' })

		expect(forward()).toBeDisabled()
	})

	it('ignores a second button pressed during a hold', async () => {
		renderSubject()

		await fireEvent.keyDown(forward(), { key: ' ' })
		await fireEvent.keyDown(backward(), { key: ' ' })

		expect(onpress).toHaveBeenCalledExactlyOnceWith('forward')
	})

	it('does not report a release when the button not held is lifted', async () => {
		renderSubject()
		await fireEvent.keyDown(forward(), { key: ' ' })
		await fireEvent.keyDown(backward(), { key: ' ' })

		await fireEvent.keyUp(backward(), { key: ' ' })

		expect(onrelease).not.toHaveBeenCalled()
	})
})
