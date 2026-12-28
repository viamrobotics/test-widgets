import '../../../../app.css'

import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { useFakeClock } from '../../__tests__/fixtures/fake-clock'
import { RESULT_MS } from '../../clipboard-result'
import Subject from '../SectionErrors.svelte'
import { namedError, notFound } from './fixtures/section-errors'
import Scoped from './SectionErrorsScoped.spec.svelte'

const MIN_TARGET_PX = 24

function notPowered() {
	return namedError('RpcError', 'base is not powered')
}

function glyph() {
	return screen.getByRole('button').firstElementChild
}

function indicator() {
	return screen.getByRole('button', { name: /error/u })
}

async function openPanel(user: Pick<typeof userEvent, 'click'> = userEvent) {
	await user.click(indicator())
	return screen.findByRole('dialog')
}

function copyButton(panel: HTMLElement) {
	return within(panel).getByRole('button')
}

function panelStatus(panel: HTMLElement) {
	return panel.querySelector('[aria-live="polite"]')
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
	it('names the idle button "No errors"', () => {
		render(Subject, { errors: [] })

		expect(screen.getByRole('button', { name: 'No errors' })).toBeInTheDocument()
	})

	it('draws no count while idle', () => {
		render(Subject, { errors: [] })

		expect(screen.getByRole('button', { name: 'No errors' }).textContent).not.toMatch(/\d/u)
	})

	it('reads "No errors" with no Copy button in the idle panel', async () => {
		render(Subject, { errors: [] })

		const panel = await openPanel()

		expect(panel).toHaveTextContent('No errors')
		expect(within(panel).queryByRole('button')).not.toBeInTheDocument()
	})

	it('prefixes its name with the enclosing scope method', () => {
		render(Scoped, { method: 'IsMoving' })

		expect(screen.getByRole('button', { name: 'IsMoving: No errors' })).toBeInTheDocument()
	})

	it('keeps the name of the errors a caller passes, without the enclosing scope method', () => {
		render(Scoped, { method: 'IsMoving', errors: [notFound()] })

		expect(screen.getByRole('button', { name: '1 error, show details' })).toBeInTheDocument()
		expect(liveRegion().textContent).toBe('1 error')
	})

	it('names the indicator and its announcement with label when it has its own errors', () => {
		render(Subject, { errors: [notFound()], label: 'Stop' })

		expect(screen.getByRole('button', { name: 'Stop: 1 error, show details' })).toBeInTheDocument()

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

		const button = screen.getByRole('button', { name: '2 errors, show details' })
		expect(button).toHaveTextContent('2')
	})

	it('keeps the 24 px target height and widens to fit the count', async () => {
		const { rerender } = render(Subject, { errors: [] })
		const idle = indicator().getBoundingClientRect()

		await rerender({ errors: [notFound(), notPowered()] })

		const failing = indicator().getBoundingClientRect()
		expect(idle.height, 'the 24 px target size').toBe(MIN_TARGET_PX)
		expect(failing.height, 'the 24 px target size').toBe(MIN_TARGET_PX)
		expect(failing.width).toBeGreaterThan(idle.width)
		expect(indicator().scrollWidth).toBeLessThanOrEqual(indicator().clientWidth)
	})

	it('lists every error in full in the panel a click opens', async () => {
		render(Subject, { errors: [notFound(), notPowered()] })

		const panel = await openPanel()

		expect(within(panel).getByText('ConnectionError: Resource not found')).toBeInTheDocument()
		expect(within(panel).getByText('RpcError: base is not powered')).toBeInTheDocument()
	})

	it.each(['{Enter}', ' '])('opens the panel from the keyboard with "%s"', async (key) => {
		render(Subject, { errors: [notFound()] })

		await userEvent.tab()
		await userEvent.keyboard(key)

		const panel = await screen.findByRole('dialog')
		expect(within(panel).getByText('ConnectionError: Resource not found')).toBeInTheDocument()
	})

	it('shows no panel on hover or focus alone', async () => {
		render(Subject, { errors: [notFound()] })

		await userEvent.hover(indicator())
		await userEvent.tab()

		expect(indicator()).toHaveFocus()
		expect(indicator()).toHaveAttribute('aria-expanded', 'false')
		expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
	})

	it('returns focus to the indicator on Escape', async () => {
		render(Subject, { errors: [notFound()] })
		const panel = await openPanel()
		await vi.waitFor(() => {
			expect(copyButton(panel)).toHaveFocus()
		})

		await userEvent.keyboard('{Escape}')

		await vi.waitFor(() => {
			expect(indicator()).toHaveFocus()
		})

		expect(indicator()).toHaveAttribute('aria-expanded', 'false')
	})

	it('scrolls a long error inside the panel', async () => {
		render(Subject, { errors: [namedError('RpcError', 'stack frame '.repeat(2000))] })

		const panel = await openPanel()

		await expect.poll(() => panel.getBoundingClientRect().height).toBeLessThan(window.innerHeight)
		expect(panel.scrollHeight).toBeGreaterThan(panel.clientHeight)
		panel.scrollTop = panel.scrollHeight
		expect(panel.scrollTop).toBeGreaterThan(0)
	})

	it.each([
		{ errors: [notFound()], summary: '1 error' },
		{ errors: [notFound(), notPowered()], summary: '2 errors' },
	])('titles the panel "$summary"', async ({ errors, summary }) => {
		render(Subject, { errors })

		expect(await openPanel()).toHaveAccessibleName(summary)
	})

	it('shows the enclosing scope errors when none are passed', async () => {
		render(Scoped, { method: 'Open', scopeErrors: [notPowered()] })

		await userEvent.click(screen.getByRole('button', { name: 'Open: 1 error, show details' }))

		expect(await screen.findByText('RpcError: base is not powered')).toBeInTheDocument()
	})

	it('announces the method that failed when one scope error is held', () => {
		render(Scoped, { method: 'Open', scopeErrors: [notPowered()] })

		expect(liveRegion().textContent).toBe('Open failed')
	})

	it('announces the count and the method when more than one scope error is held', () => {
		render(Scoped, { method: 'Open', scopeErrors: [notFound(), notPowered()] })

		expect(liveRegion().textContent).toBe('2 errors in Open')
	})

	describe('Copy', () => {
		it('copies every error to the clipboard', async () => {
			const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
			render(Subject, { errors: [notFound(), notPowered()] })

			await userEvent.click(copyButton(await openPanel()))

			expect(writeText).toHaveBeenCalledExactlyOnceWith(
				'ConnectionError: Resource not found\nRpcError: base is not powered'
			)
		})

		it.each([
			{ outcome: 'Copied', write: () => Promise.resolve() },
			{ outcome: 'Copy failed', write: () => Promise.reject(new Error('clipboard denied')) },
		])('shows and announces "$outcome" once the write settles', async ({ outcome, write }) => {
			vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(write)
			render(Subject, { errors: [notFound()] })
			const panel = await openPanel()
			expect(panelStatus(panel)?.textContent.trim()).toBe('')

			await userEvent.click(copyButton(panel))

			await vi.waitFor(() => {
				expect(copyButton(panel)).toHaveAccessibleName(outcome)
			})

			expect(panelStatus(panel)).toHaveTextContent(outcome)
		})

		it('goes back to Copy once the result time passes', async () => {
			const user = useFakeClock()
			vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
			render(Subject, { errors: [notFound()] })
			const panel = await openPanel(user)
			await user.click(copyButton(panel))
			await vi.advanceTimersByTimeAsync(0)
			expect(copyButton(panel), 'the result shows first').toHaveAccessibleName('Copied')

			await vi.advanceTimersByTimeAsync(RESULT_MS)

			expect(copyButton(panel)).toHaveAccessibleName('Copy')
			expect(panelStatus(panel)?.textContent.trim()).toBe('')
		})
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
