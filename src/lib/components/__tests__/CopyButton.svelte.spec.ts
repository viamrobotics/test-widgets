import '../../../app.css'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { page, userEvent as pointer } from 'vitest/browser'

import CopyButton from '../CopyButton.svelte'
import { useFakeClock } from './fixtures/fake-clock'
import { politeStatus } from './fixtures/polite-status'

const RESULT_MS = 750

function copyButton() {
	return screen.getByRole('button', { name: 'Copy to clipboard' })
}

function deferred() {
	let resolve: () => void = () => {}
	let reject: (reason: Error) => void = () => {}
	const promise = new Promise<void>((resolvePromise, rejectPromise) => {
		resolve = resolvePromise
		reject = rejectPromise
	})

	return { promise, resolve, reject }
}

describe('CopyButton', () => {
	it('writes the data to the clipboard', async () => {
		const writeText = vi.spyOn(globalThis.navigator.clipboard, 'writeText')
		writeText.mockResolvedValue()
		render(CopyButton, { data: '{"x":1}' })

		await userEvent.click(copyButton())

		expect(writeText).toHaveBeenCalledExactlyOnceWith('{"x":1}')
	})

	it('says Copied once the write settles', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'writeText').mockResolvedValue()
		const { container } = render(CopyButton, { data: '{"x":1}' })

		await userEvent.click(copyButton())

		await vi.waitFor(() => {
			expect(politeStatus(container)).toHaveTextContent('Copied')
		})
	})

	it('shows no success while the write is pending', async () => {
		const write = deferred()
		vi.spyOn(globalThis.navigator.clipboard, 'writeText').mockReturnValue(write.promise)
		const { container } = render(CopyButton, { data: 'abc' })

		await userEvent.click(copyButton())

		expect(
			politeStatus(container)?.textContent,
			'nothing is announced before the write settles'
		).toBe('')
	})

	it('says Copy failed when the write is rejected', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))
		const { container } = render(CopyButton, { data: 'abc' })

		await userEvent.click(copyButton())

		await vi.waitFor(() => {
			expect(politeStatus(container)).toHaveTextContent('Copy failed')
		})
	})

	it.each([
		{ result: 'Copied', write: () => Promise.resolve() },
		{ result: 'Copy failed', write: () => Promise.reject(new Error('denied')) },
	])('shows $result in the tooltip after a click', async ({ result, write }) => {
		vi.spyOn(globalThis.navigator.clipboard, 'writeText').mockImplementation(write)
		const { container } = render(CopyButton, { data: 'abc' })
		// The tooltip opens only for a pointer that arrives, so the pointer starts beside the button.
		container.style.padding = '80px'
		const button = page.elementLocator(copyButton())
		await pointer.hover(page.elementLocator(container), { position: { x: 5, y: 5 } })
		await pointer.hover(button)
		await screen.findByRole('tooltip')

		await pointer.click(button)

		await vi.waitFor(() => {
			expect(screen.getByRole('tooltip')).toHaveTextContent(result)
		})
	})

	it('empties the announcement once the result time passes', async () => {
		const user = useFakeClock()
		vi.spyOn(globalThis.navigator.clipboard, 'writeText').mockResolvedValue()
		const { container } = render(CopyButton, { data: 'abc' })

		await user.click(copyButton())
		await vi.advanceTimersByTimeAsync(0)
		expect(politeStatus(container), 'the result shows first').toHaveTextContent('Copied')

		await vi.advanceTimersByTimeAsync(RESULT_MS)

		expect(politeStatus(container)?.textContent).toBe('')
	})

	it('restarts the result timer on a second copy', async () => {
		const user = useFakeClock()
		vi.spyOn(globalThis.navigator.clipboard, 'writeText').mockResolvedValue()
		const { container } = render(CopyButton, { data: 'abc' })
		await user.click(copyButton())
		await vi.advanceTimersByTimeAsync(RESULT_MS / 2)
		await user.click(copyButton())
		await vi.advanceTimersByTimeAsync(0)

		await vi.advanceTimersByTimeAsync(RESULT_MS / 2 + 1)

		expect(politeStatus(container), 'the first timer would have ended it').toHaveTextContent(
			'Copied'
		)

		await vi.advanceTimersByTimeAsync(RESULT_MS / 2)

		expect(politeStatus(container)?.textContent, 'the second timer ends it').toBe('')
	})

	it('names the button by a custom ariaLabel', () => {
		render(CopyButton, { data: 'abc', ariaLabel: 'Copy pose' })

		expect(screen.getByRole('button', { name: 'Copy pose' })).toBeInTheDocument()
	})

	it('does not let the click bubble to a parent', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'writeText').mockResolvedValue()
		const onParentClick = vi.fn()
		document.body.addEventListener('click', onParentClick)
		onTestFinished(() => {
			document.body.removeEventListener('click', onParentClick)
		})

		render(CopyButton, { data: 'abc' })

		await userEvent.click(copyButton())

		expect(onParentClick).not.toHaveBeenCalled()
	})
})
