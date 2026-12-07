import { mdiCheck, mdiContentCopy } from '@mdi/js'
import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import SectionError from '../SectionError.svelte'
import { namedError } from './fixtures/section-errors'
import Subject from './SectionError.spec.svelte'

function notPowered() {
	return namedError('RpcError', 'gripper is not powered')
}

function indicator(name: string) {
	return screen.getByRole('button', { name })
}

function inlineLine() {
	return screen.queryByRole('button', { name: 'Copy error' })
}

function copyIconPath() {
	return screen.getByRole('button', { name: 'Copy error' }).querySelector('path')?.getAttribute('d')
}

describe('<Section.Error>', () => {
	it("adds an inner form's error to the section's indicator instead of rendering it inline", () => {
		render(Subject, { error: notPowered() })

		expect(indicator('Open: 1 error, copy to clipboard')).toBeInTheDocument()
		expect(inlineLine()).not.toBeInTheDocument()
	})

	it("announces an inner form's error through the section's live region", () => {
		render(Subject, { error: notPowered() })

		expect(document.querySelector('[aria-live="polite"]')).not.toBeEmptyDOMElement()
	})

	it('clears from the indicator when the error clears', async () => {
		const { rerender } = render(Subject, { error: notPowered() })

		await rerender({ error: null })

		expect(indicator('Open: No errors')).toBeInTheDocument()
	})

	it('clears from the indicator when the form unmounts', async () => {
		const { rerender } = render(Subject, { error: notPowered() })

		await rerender({ error: notPowered(), showForm: false })

		expect(indicator('Open: No errors')).toBeInTheDocument()
	})

	it("counts once when the section's own mutation fails the same way", () => {
		render(Subject, { error: notPowered(), mutationError: notPowered() })

		expect(indicator('Open: 1 error, copy to clipboard')).toBeInTheDocument()
	})

	it('renders the error inline outside a section', () => {
		render(SectionError, { error: notPowered() })

		expect(screen.getByRole('alert')).toHaveTextContent('RpcError: gripper is not powered')
		expect(inlineLine()).toBeInTheDocument()
	})

	it.each([
		{ label: 'null', error: null },
		{ label: 'undefined', error: undefined },
	])('renders nothing outside a section when the error is $label', ({ error }) => {
		render(SectionError, { error })

		expect(inlineLine()).not.toBeInTheDocument()
	})

	it('gives the inline line the id it was passed', () => {
		render(SectionError, { error: notPowered(), id: 'do-command-output' })

		expect(screen.getByText('RpcError: gripper is not powered')).toHaveAttribute(
			'id',
			'do-command-output'
		)
	})

	it('copies the inline error text to the clipboard', async () => {
		const user = userEvent.setup()
		const writeText = vi.fn().mockResolvedValue(undefined)
		vi.stubGlobal('navigator', { clipboard: { writeText } })
		render(SectionError, { error: notPowered() })

		await user.click(screen.getByRole('button', { name: 'Copy error' }))

		expect(writeText).toHaveBeenCalledWith('RpcError: gripper is not powered')
	})

	it('logs the failure and keeps the copy icon when the clipboard rejects', async () => {
		const failure = new Error('clipboard denied')
		const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
		vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(failure) } })
		render(SectionError, { error: notPowered() })

		await fireEvent.click(screen.getByRole('button', { name: 'Copy error' }))

		expect(logError).toHaveBeenCalledWith('Failed to copy error to clipboard', failure)
		expect(copyIconPath()).toBe(mdiContentCopy)
	})

	describe('after a copy', () => {
		beforeEach(() => {
			vi.useFakeTimers()
			vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } })
		})

		afterEach(() => {
			vi.useRealTimers()
		})

		it('shows a check', async () => {
			render(SectionError, { error: notPowered() })

			await fireEvent.click(screen.getByRole('button', { name: 'Copy error' }))
			await vi.advanceTimersByTimeAsync(0)

			expect(copyIconPath()).toBe(mdiCheck)
		})

		it('restores the copy icon', async () => {
			render(SectionError, { error: notPowered() })
			await fireEvent.click(screen.getByRole('button', { name: 'Copy error' }))
			await vi.advanceTimersByTimeAsync(0)

			await vi.advanceTimersByTimeAsync(750)

			expect(copyIconPath()).toBe(mdiContentCopy)
		})
	})
})
