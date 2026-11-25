import '../../../app.css'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import PasteButton from '../PasteButton.svelte'

const pasteButton = () => screen.getByRole('button', { name: 'Paste from clipboard' })

const status = (container: HTMLElement) => container.querySelector('[aria-live="polite"]')

const RESULT_MS = 750

const useFakeClock = () => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
	onTestFinished(() => {
		vi.useRealTimers()
	})
	return userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
}

describe('PasteButton', () => {
	it('passes the clipboard text to onPaste', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockResolvedValue('{"x":1}')
		const onPaste = vi.fn(() => true)
		render(PasteButton, { onPaste })

		await userEvent.click(pasteButton())

		await vi.waitFor(() => {
			expect(onPaste).toHaveBeenCalledExactlyOnceWith('{"x":1}')
		})
	})

	it('says Pasted when onPaste returns true', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockResolvedValue('{"x":1}')
		const { container } = render(PasteButton, { onPaste: () => true })

		await userEvent.click(pasteButton())

		await vi.waitFor(() => {
			expect(status(container)).toHaveTextContent('Pasted')
		})
	})

	it('hands an empty clipboard string to onPaste', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockResolvedValue('')
		const onPaste = vi.fn(() => false)
		render(PasteButton, { onPaste })

		await userEvent.click(pasteButton())

		await vi.waitFor(() => {
			expect(onPaste).toHaveBeenCalledExactlyOnceWith('')
		})
	})

	it('says Paste failed when onPaste rejects the text', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockResolvedValue('nope')
		const { container } = render(PasteButton, { onPaste: () => false })

		await userEvent.click(pasteButton())

		await vi.waitFor(() => {
			expect(status(container)).toHaveTextContent('Paste failed')
		})
	})

	it('does not call onPaste when the clipboard read is rejected', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockRejectedValue(new Error('denied'))
		const onPaste = vi.fn(() => true)
		const { container } = render(PasteButton, { onPaste })

		await userEvent.click(pasteButton())

		await vi.waitFor(() => {
			expect(status(container), 'the read has settled').toHaveTextContent('Paste failed')
		})
		expect(onPaste).not.toHaveBeenCalled()
	})

	it('says Paste failed when the clipboard read is rejected', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockRejectedValue(new Error('denied'))
		const { container } = render(PasteButton, { onPaste: () => true })

		await userEvent.click(pasteButton())

		await vi.waitFor(() => {
			expect(status(container)).toHaveTextContent('Paste failed')
		})
	})

	it('empties the announcement once the result time passes', async () => {
		const user = useFakeClock()
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockResolvedValue('{"x":1}')
		const { container } = render(PasteButton, { onPaste: () => true })

		await user.click(pasteButton())
		await vi.advanceTimersByTimeAsync(0)
		expect(status(container), 'the result shows first').toHaveTextContent('Pasted')

		await vi.advanceTimersByTimeAsync(RESULT_MS)

		expect(status(container)?.textContent).toBe('')
	})

	it('names the button by a custom ariaLabel', () => {
		render(PasteButton, { onPaste: () => true, ariaLabel: 'Paste pose' })

		expect(screen.getByRole('button', { name: 'Paste pose' })).toBeInTheDocument()
	})

	it('does not let the click bubble to a parent', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockResolvedValue('{"x":1}')
		const onParentClick = vi.fn()
		document.body.addEventListener('click', onParentClick)
		onTestFinished(() => {
			document.body.removeEventListener('click', onParentClick)
		})
		render(PasteButton, { onPaste: () => true })

		await userEvent.click(pasteButton())

		expect(onParentClick).not.toHaveBeenCalled()
	})
})
