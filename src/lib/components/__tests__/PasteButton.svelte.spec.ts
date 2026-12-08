import '../../../app.css'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import PasteButton from '../PasteButton.svelte'
import { useFakeClock } from './fixtures/fake-clock'
import { politeStatus } from './fixtures/polite-status'

const RESULT_MS = 750

function pasteButton() {
	return screen.getByRole('button', { name: 'Paste from clipboard' })
}

describe('PasteButton', () => {
	it('passes the clipboard text to onpaste', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockResolvedValue('{"x":1}')
		const onpaste = vi.fn(() => true)
		render(PasteButton, { onpaste })

		await userEvent.click(pasteButton())

		await vi.waitFor(() => {
			expect(onpaste).toHaveBeenCalledExactlyOnceWith('{"x":1}')
		})
	})

	it('says Pasted when onpaste returns true', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockResolvedValue('{"x":1}')
		const { container } = render(PasteButton, { onpaste: () => true })

		await userEvent.click(pasteButton())

		await vi.waitFor(() => {
			expect(politeStatus(container)).toHaveTextContent('Pasted')
		})
	})

	it('hands an empty clipboard string to onpaste', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockResolvedValue('')
		const onpaste = vi.fn(() => false)
		render(PasteButton, { onpaste })

		await userEvent.click(pasteButton())

		await vi.waitFor(() => {
			expect(onpaste).toHaveBeenCalledExactlyOnceWith('')
		})
	})

	it('says Paste failed when onpaste rejects the text', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockResolvedValue('nope')
		const { container } = render(PasteButton, { onpaste: () => false })

		await userEvent.click(pasteButton())

		await vi.waitFor(() => {
			expect(politeStatus(container)).toHaveTextContent('Paste failed')
		})
	})

	it('does not call onpaste when the clipboard read is rejected', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockRejectedValue(new Error('denied'))
		const onpaste = vi.fn(() => true)
		const { container } = render(PasteButton, { onpaste })

		await userEvent.click(pasteButton())

		await vi.waitFor(() => {
			expect(politeStatus(container), 'the read has settled').toHaveTextContent('Paste failed')
		})

		expect(onpaste).not.toHaveBeenCalled()
	})

	it('says Paste failed when the clipboard read is rejected', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockRejectedValue(new Error('denied'))
		const { container } = render(PasteButton, { onpaste: () => true })

		await userEvent.click(pasteButton())

		await vi.waitFor(() => {
			expect(politeStatus(container)).toHaveTextContent('Paste failed')
		})
	})

	it('empties the announcement once the result time passes', async () => {
		const user = useFakeClock()
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockResolvedValue('{"x":1}')
		const { container } = render(PasteButton, { onpaste: () => true })

		await user.click(pasteButton())
		await vi.advanceTimersByTimeAsync(0)
		expect(politeStatus(container), 'the result shows first').toHaveTextContent('Pasted')

		await vi.advanceTimersByTimeAsync(RESULT_MS)

		expect(politeStatus(container)?.textContent).toBe('')
	})

	it('names the button by a custom ariaLabel', () => {
		render(PasteButton, { ariaLabel: 'Paste pose', onpaste: () => true })

		expect(screen.getByRole('button', { name: 'Paste pose' })).toBeInTheDocument()
	})

	it('does not let the click bubble to a parent', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockResolvedValue('{"x":1}')
		const onParentClick = vi.fn()
		document.body.addEventListener('click', onParentClick)
		onTestFinished(() => {
			document.body.removeEventListener('click', onParentClick)
		})

		render(PasteButton, { onpaste: () => true })

		await userEvent.click(pasteButton())

		expect(onParentClick).not.toHaveBeenCalled()
	})
})
