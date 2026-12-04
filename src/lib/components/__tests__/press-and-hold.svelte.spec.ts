import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from './__fixtures__/PressAndHoldButton.svelte'

describe('pressAndHold', () => {
	let user: ReturnType<typeof userEvent.setup>
	let onPress: () => void
	let onRelease: () => void
	let unmount: () => void

	beforeEach(() => {
		user = userEvent.setup()
		onPress = vi.fn()
		onRelease = vi.fn()
		;({ unmount } = render(Subject, { onPress, onRelease }))
	})

	const getButton = () => screen.getByRole('button', { name: /hold/iu })

	const holdKeys = [
		{ key: ' ', down: '[Space>]', up: '[/Space]' },
		{ key: 'Enter', down: '{Enter>}', up: '{/Enter}' },
	]

	it('presses on pointer down', async () => {
		await user.pointer({ target: getButton(), keys: '[MouseLeft>]' })

		expect(onPress).toHaveBeenCalledTimes(1)
		expect(onRelease).not.toHaveBeenCalled()
	})

	it('releases on pointer up', async () => {
		await user.pointer({ target: getButton(), keys: '[MouseLeft>]' })

		await user.pointer({ keys: '[/MouseLeft]' })

		expect(onPress).toHaveBeenCalledTimes(1)
		expect(onRelease).toHaveBeenCalledTimes(1)
	})

	it('ignores a non-primary pointer button', async () => {
		await user.pointer({ target: getButton(), keys: '[MouseRight]' })

		expect(onPress).not.toHaveBeenCalled()
		expect(onRelease).not.toHaveBeenCalled()
	})

	it.each(holdKeys)('holds while $down is down and releases on key up', async ({ down, up }) => {
		getButton().focus()
		await user.keyboard(down)

		expect(onPress).toHaveBeenCalledTimes(1)
		expect(onRelease).not.toHaveBeenCalled()

		await user.keyboard(up)

		expect(onRelease).toHaveBeenCalledTimes(1)
	})

	it.each(holdKeys)('cancels the default action of a $down keydown', ({ key }) => {
		const keydown = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })

		getButton().dispatchEvent(keydown)

		expect(keydown.defaultPrevented).toBe(true)
	})

	it('presses nothing for a key outside the hold set', async () => {
		getButton().focus()

		await user.keyboard('a')

		expect(onPress).not.toHaveBeenCalled()
	})

	it('keeps a pointer hold when a key outside the hold set lifts', async () => {
		await user.pointer({ target: getButton(), keys: '[MouseLeft>]' })

		await user.keyboard('a')

		expect(onRelease).not.toHaveBeenCalled()
	})

	it('presses once while a held key repeats', async () => {
		getButton().focus()
		await user.keyboard('{Enter>3/}')

		expect(onPress).toHaveBeenCalledTimes(1)
		expect(onRelease).toHaveBeenCalledTimes(1)
	})

	it('releases when the pointer is cancelled mid-hold', async () => {
		const button = getButton()
		await user.pointer({ target: button, keys: '[MouseLeft>]' })

		button.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }))

		expect(onRelease).toHaveBeenCalledTimes(1)
	})

	it('releases when the pointer capture is lost mid-hold', async () => {
		const button = getButton()
		await user.pointer({ target: button, keys: '[MouseLeft>]' })

		button.dispatchEvent(new PointerEvent('lostpointercapture', { bubbles: true }))

		expect(onRelease).toHaveBeenCalledTimes(1)
	})

	it('releases when the button loses focus mid-hold', async () => {
		const button = getButton()
		button.focus()
		await user.keyboard('[Space>]')
		button.blur()

		expect(onRelease).toHaveBeenCalledTimes(1)
	})

	it('releases when the window loses focus mid-hold', async () => {
		await user.pointer({ target: getButton(), keys: '[MouseLeft>]' })
		expect(onRelease).not.toHaveBeenCalled()

		window.dispatchEvent(new Event('blur'))

		expect(onRelease).toHaveBeenCalledTimes(1)
	})

	it('releases when a context menu opens mid-hold', async () => {
		await user.pointer({ target: getButton(), keys: '[MouseLeft>]' })
		expect(onRelease).not.toHaveBeenCalled()

		getButton().dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))

		expect(onRelease).toHaveBeenCalledTimes(1)
	})

	it('releases when the tab becomes hidden mid-hold', async () => {
		await user.pointer({ target: getButton(), keys: '[MouseLeft>]' })
		vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
		document.dispatchEvent(new Event('visibilitychange'))

		expect(onRelease).toHaveBeenCalledTimes(1)
	})

	it('releases when the button unmounts mid-hold without focus', async () => {
		const button = getButton()
		button.addEventListener('mousedown', (event) => {
			event.preventDefault()
		})
		await user.pointer({ target: button, keys: '[MouseLeft>]' })
		expect(button).not.toHaveFocus()

		unmount()

		expect(onRelease).toHaveBeenCalledTimes(1)
	})

	it('calls nothing when released without a press', async () => {
		const button = getButton()
		button.focus()
		await user.keyboard('[/Space]')
		button.blur()

		expect(onPress).not.toHaveBeenCalled()
		expect(onRelease).not.toHaveBeenCalled()
	})
})
