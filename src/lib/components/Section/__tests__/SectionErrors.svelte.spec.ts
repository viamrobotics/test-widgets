import { fireEvent, render, screen, within } from '@testing-library/svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../SectionErrors.svelte'
import { namedError, notFound } from './fixtures/section-errors'
import Scoped from './SectionErrorsScoped.spec.svelte'

function notPowered() {
	return namedError('RpcError', 'base is not powered')
}

function glyph() {
	return screen.getByRole('button').firstElementChild
}

function liveRegion() {
	const region = document.querySelector('[aria-live="polite"]')
	if (!region) throw new Error('<SectionErrors> rendered no polite live region')
	return region
}

function watchMutationTypes(node: Node) {
	const delivered: MutationRecord[] = []
	const observer = new MutationObserver((records) => {
		delivered.push(...records)
	})

	observer.observe(node, { childList: true, characterData: true, subtree: true })

	return () => [...delivered, ...observer.takeRecords()].map((record) => record.type)
}

describe('<SectionErrors>', () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('names the idle button "No errors"', () => {
		render(Subject, { errors: [] })

		expect(screen.getByRole('button', { name: 'No errors' })).toBeInTheDocument()
	})

	it('draws no count while idle', () => {
		render(Subject, { errors: [] })

		expect(screen.getByRole('button', { name: 'No errors' }).textContent).not.toMatch(/\d/u)
	})

	it('reads "No errors" with no copy hint in the idle tooltip', async () => {
		render(Subject, { errors: [] })

		await fireEvent.focusIn(screen.getByRole('button', { name: 'No errors' }))

		expect(screen.getByRole('tooltip')).toHaveTextContent('No errors')
		expect(screen.queryByText('Click to copy')).not.toBeInTheDocument()
	})

	it('prefixes its name with the enclosing scope method', () => {
		render(Scoped, { method: 'IsMoving' })

		expect(screen.getByRole('button', { name: 'IsMoving: No errors' })).toBeInTheDocument()
	})

	it('keeps the name of the errors a caller passes, without the enclosing scope method', () => {
		render(Scoped, { method: 'IsMoving', errors: [notFound()] })

		expect(screen.getByRole('button', { name: '1 error, copy to clipboard' })).toBeInTheDocument()
		expect(liveRegion().textContent).toBe('1 error')
	})

	it('names the indicator and its announcement with label when it has its own errors', () => {
		render(Subject, { errors: [notFound()], label: 'Stop' })

		expect(
			screen.getByRole('button', { name: 'Stop: 1 error, copy to clipboard' })
		).toBeInTheDocument()

		expect(liveRegion().textContent).toBe('Stop failed')
	})

	it('names the idle indicator with label when it has no errors', () => {
		render(Subject, { errors: [], label: 'Stop' })

		expect(screen.getByRole('button', { name: 'Stop: No errors' })).toBeInTheDocument()
	})

	it('keeps its plain name in a scope with no method', () => {
		render(Scoped, {})

		expect(screen.getByRole('button', { name: 'No errors' })).toBeInTheDocument()
	})

	it('names the count in the accessible name', () => {
		render(Subject, { errors: [notFound(), notPowered()] })

		const button = screen.getByRole('button', { name: '2 errors, copy to clipboard' })
		expect(button).toHaveTextContent('2')
	})

	it('lists each error in the tooltip', async () => {
		render(Subject, { errors: [notFound(), notPowered()] })

		await fireEvent.focusIn(screen.getByRole('button'))

		expect(screen.getByText('ConnectionError: Resource not found')).toBeInTheDocument()
		expect(screen.getByText('RpcError: base is not powered')).toBeInTheDocument()
		expect(screen.getByText('Click to copy')).toBeInTheDocument()
	})

	it.each([
		{ errors: [notFound()], summary: '1 error' },
		{ errors: [notFound(), notPowered()], summary: '2 errors' },
	])('heads the tooltip with "$summary"', async ({ errors, summary }) => {
		render(Subject, { errors })

		await fireEvent.focusIn(screen.getByRole('button'))

		expect(within(screen.getByRole('tooltip')).getByText(summary)).toBeInTheDocument()
	})

	it('shows the enclosing scope errors when none are passed', async () => {
		render(Scoped, { method: 'Open', scopeErrors: [notPowered()] })

		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'Open: 1 error, copy to clipboard' })
		)

		expect(screen.getByText('RpcError: base is not powered')).toBeInTheDocument()
	})

	it('announces the method that failed when one scope error is held', () => {
		render(Scoped, { method: 'Open', scopeErrors: [notPowered()] })

		expect(liveRegion().textContent).toBe('Open failed')
	})

	it('announces the count and the method when more than one scope error is held', () => {
		render(Scoped, { method: 'Open', scopeErrors: [notFound(), notPowered()] })

		expect(liveRegion().textContent).toBe('2 errors in Open')
	})

	describe('on click', () => {
		it('copies every line to the clipboard', async () => {
			const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
			render(Subject, { errors: [notFound(), notPowered()] })

			await fireEvent.click(screen.getByRole('button'))

			expect(writeText).toHaveBeenCalledWith(
				'ConnectionError: Resource not found\nRpcError: base is not powered'
			)
		})

		it('shows the copied state', async () => {
			vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
			render(Subject, { errors: [notFound(), notPowered()] })
			await fireEvent.focusIn(screen.getByRole('button'))

			await fireEvent.click(screen.getByRole('button'))
			await vi.advanceTimersByTimeAsync(0)

			expect(screen.getByRole('button', { name: 'Copied 2 errors' })).toBeInTheDocument()
			expect(screen.getByText('Copied')).toBeInTheDocument()
		})

		it('restores the copy state once the confirmation passes', async () => {
			vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
			render(Subject, { errors: [notFound(), notPowered()] })
			await fireEvent.click(screen.getByRole('button'))
			await vi.advanceTimersByTimeAsync(0)

			await vi.advanceTimersByTimeAsync(750)

			expect(
				screen.getByRole('button', { name: '2 errors, copy to clipboard' })
			).toBeInTheDocument()
		})

		it('logs the failure and keeps the copy state when the clipboard rejects', async () => {
			const failure = new Error('clipboard denied')
			vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(failure)
			const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
			render(Subject, { errors: [notFound()] })

			await fireEvent.click(screen.getByRole('button'))
			await vi.advanceTimersByTimeAsync(0)

			expect(logError).toHaveBeenCalledWith('Failed to copy errors to clipboard', failure)
			expect(screen.getByRole('button', { name: '1 error, copy to clipboard' })).toBeInTheDocument()
		})
	})

	it('does not copy while idle', async () => {
		const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
		render(Subject, { errors: [] })

		await fireEvent.click(screen.getByRole('button'))
		await vi.advanceTimersByTimeAsync(0)

		expect(writeText).not.toHaveBeenCalled()
		expect(screen.getByRole('button', { name: 'No errors' })).toBeInTheDocument()
	})

	it('draws the arrival cue when the first error arrives', async () => {
		const { rerender } = render(Subject, { errors: [] })
		expect(glyph()).not.toHaveClass('arrival')

		await rerender({ errors: [notFound()] })

		expect(glyph()).toHaveClass('arrival')
	})

	it('restarts the arrival animation when the error set changes', async () => {
		const { rerender } = render(Subject, { errors: [notFound()] })
		const first = glyph()?.getAnimations()[0]

		await rerender({ errors: [notFound(), notPowered()] })

		expect(glyph()?.getAnimations()).toHaveLength(1)
		expect(glyph()?.getAnimations()[0]).not.toBe(first)
	})

	it('keeps the arrival animation running when the same error repeats', async () => {
		const { rerender } = render(Subject, { errors: [notFound()] })
		const first = glyph()?.getAnimations()[0]
		expect(first).toBeInstanceOf(Animation)

		await rerender({ errors: [notFound()] })

		expect(glyph()?.getAnimations()[0]).toBe(first)
	})

	it('announces nothing through the live region while idle', () => {
		render(Subject, { errors: [] })

		expect(liveRegion().textContent).toBe('')
	})

	it('announces the count through the live region when errors arrive', async () => {
		const { rerender } = render(Subject, { errors: [] })

		await rerender({ errors: [notFound(), notPowered()] })

		expect(liveRegion().textContent).toBe('2 errors')
	})

	it('leaves the live region untouched when the same error arrives again', async () => {
		const { rerender } = render(Subject, { errors: [notFound()] })
		const mutationTypes = watchMutationTypes(liveRegion())

		await rerender({ errors: [notFound()] })

		expect(mutationTypes()).toEqual([])
	})

	it('announces the count again when a different error replaces the held one', async () => {
		const { rerender } = render(Subject, { errors: [notFound()] })
		const mutationTypes = watchMutationTypes(liveRegion())

		await rerender({ errors: [notPowered()] })

		expect(mutationTypes()).toContain('childList')
		expect(liveRegion().textContent).toBe('1 error')
	})
})
