import '../../../app.css'

import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { tick } from 'svelte'
import { afterEach, describe, expect, it, type Mock, vi } from 'vitest'

import type { InFlightOutcome } from '../in-flight-guard.svelte'

import Host from './fixtures/ConfirmStepHost.svelte'

const label = 'Reset to zero'
const confirmLabel = 'Confirm reset'
const blockedMessage = 'Wait for the other call to finish.'
const DONE_MS = 500
const ONE_HOUR_MS = 3_600_000

interface Deferred {
	promise: Promise<InFlightOutcome>
	settle: (outcome: InFlightOutcome) => void
}

function deferred(): Deferred {
	let settle: (outcome: InFlightOutcome) => void = () => {}
	const promise = new Promise<InFlightOutcome>((resolve) => {
		settle = resolve
	})

	return { promise, settle }
}

function renderHost(
	onconfirm: Mock<() => Promise<InFlightOutcome> | undefined>,
	isConfirmRequired = true,
	blockedReason?: string
) {
	return render(Host, {
		props: {
			label,
			confirmLabel,
			isConfirmRequired,
			onconfirm,
			blockedReason,
		},
	})
}

function sendButton() {
	return screen.getByRole('button', { name: label })
}

function confirmButton() {
	return screen.getByRole('button', { name: confirmLabel })
}

function cancelButton() {
	return screen.getByRole('button', { name: 'Cancel' })
}

function queryConfirmButton() {
	return screen.queryByRole('button', { name: confirmLabel })
}

function succeeding() {
	return vi.fn(() => Promise.resolve<InFlightOutcome>('succeeded'))
}

function announcement(container: HTMLElement) {
	return container.querySelector('[aria-live="polite"]')
}

describe('ConfirmStep', () => {
	afterEach(() => {
		vi.useRealTimers()
	})

	it('arms on one press and sends nothing', async () => {
		const onconfirm = succeeding()
		renderHost(onconfirm)

		await userEvent.click(sendButton())

		expect(onconfirm).not.toHaveBeenCalled()
		expect(confirmButton()).toBeInTheDocument()
	})

	it('moves focus to Cancel when it arms', async () => {
		renderHost(succeeding())

		await userEvent.click(sendButton())
		await tick()

		expect(cancelButton()).toHaveFocus()
	})

	it('disarms on Cancel and sends nothing', async () => {
		const onconfirm = succeeding()
		renderHost(onconfirm)

		await userEvent.click(sendButton())
		await userEvent.click(cancelButton())

		expect(onconfirm).not.toHaveBeenCalled()
		expect(queryConfirmButton()).toBeNull()
		expect(sendButton()).toBeInTheDocument()
	})

	it('returns focus to the send button after Cancel', async () => {
		renderHost(succeeding())
		await userEvent.click(sendButton())

		await userEvent.click(cancelButton())
		await tick()

		expect(sendButton()).toHaveFocus()
	})

	it('sends once on Confirm', async () => {
		const onconfirm = succeeding()
		renderHost(onconfirm)

		await userEvent.click(sendButton())
		await userEvent.click(confirmButton())

		expect(onconfirm).toHaveBeenCalledTimes(1)
		expect(queryConfirmButton()).toBeNull()
	})

	it('returns focus to the send button after Confirm', async () => {
		renderHost(succeeding())
		await userEvent.click(sendButton())

		await userEvent.click(confirmButton())
		await tick()

		expect(sendButton()).toHaveFocus()
	})

	it('disarms when focus leaves the Cancel and Confirm pair', async () => {
		const onconfirm = succeeding()
		renderHost(onconfirm)

		await userEvent.click(sendButton())
		await userEvent.click(screen.getByRole('button', { name: 'Outside' }))

		expect(queryConfirmButton()).toBeNull()
		expect(onconfirm).not.toHaveBeenCalled()
	})

	it('stays armed when Tab moves focus from Cancel to Confirm', async () => {
		renderHost(succeeding())
		await userEvent.click(sendButton())
		await tick()

		await userEvent.tab()

		expect(confirmButton()).toHaveFocus()
	})

	it('stays armed when a pointer press on Confirm blurs Cancel with no next target', async () => {
		const onconfirm = succeeding()
		renderHost(onconfirm)

		await userEvent.click(sendButton())
		await fireEvent.pointerDown(confirmButton())
		await fireEvent.focusOut(cancelButton(), { relatedTarget: null })
		expect(confirmButton(), 'a Safari press on Confirm must not disarm').toBeInTheDocument()
		await fireEvent.click(confirmButton())

		expect(onconfirm).toHaveBeenCalledTimes(1)
	})

	it('disarms on a blur with no next target once the pointer is released', async () => {
		renderHost(succeeding())
		await userEvent.click(sendButton())
		await fireEvent.pointerDown(confirmButton())
		await fireEvent.pointerUp(document.body)

		await fireEvent.focusOut(cancelButton(), { relatedTarget: null })

		expect(queryConfirmButton()).toBeNull()
	})

	it('stays armed however long the person takes', async () => {
		vi.useFakeTimers()
		const onconfirm = succeeding()
		renderHost(onconfirm)

		await fireEvent.click(sendButton())
		vi.advanceTimersByTime(ONE_HOUR_MS)
		await tick()

		expect(confirmButton()).toBeInTheDocument()
	})

	it.each([
		{ outcome: 'succeeded', text: 'Reset to zero: done' },
		{ outcome: 'failed', text: 'Reset to zero failed' },
	] satisfies { outcome: InFlightOutcome; text: string }[])(
		'announces the result after a call that $outcome',
		async ({ outcome, text }) => {
			const onconfirm = vi.fn(() => Promise.resolve<InFlightOutcome>(outcome))
			const { container } = renderHost(onconfirm, false)

			await fireEvent.click(sendButton())

			await vi.waitFor(() => {
				expect(announcement(container)).toHaveTextContent(text)
			})
		}
	)

	it('keeps the failure on the status line after the failed mark clears', async () => {
		vi.useFakeTimers()
		const onconfirm = vi.fn(() => Promise.resolve<InFlightOutcome>('failed'))
		const { container } = renderHost(onconfirm, false)

		await fireEvent.click(sendButton())
		await vi.advanceTimersByTimeAsync(0)
		expect(container.querySelector('svg'), 'the failed mark shows').not.toBeNull()

		await vi.advanceTimersByTimeAsync(DONE_MS)

		expect(container.querySelector('svg')).toBeNull()
		expect(announcement(container)).toHaveTextContent('Reset to zero failed')
	})

	it('clears the failure on the next press', async () => {
		const onconfirm = vi
			.fn<() => Promise<InFlightOutcome>>()
			.mockResolvedValueOnce('failed')
			.mockResolvedValueOnce('succeeded')

		const { container } = renderHost(onconfirm, false)

		await fireEvent.click(sendButton())
		await vi.waitFor(() => {
			expect(announcement(container)).toHaveTextContent('Reset to zero failed')
		})

		await fireEvent.click(sendButton())

		await vi.waitFor(() => {
			expect(announcement(container)).toHaveTextContent('Reset to zero: done')
		})
	})

	it('sends once for a double Confirm', async () => {
		const call = deferred()
		const onconfirm = vi.fn(() => call.promise)
		renderHost(onconfirm)

		await userEvent.click(sendButton())
		const confirm = confirmButton()
		confirm.click()
		confirm.click()
		await tick()

		expect(onconfirm).toHaveBeenCalledTimes(1)
	})

	it('does not arm on a press while a call is in flight', async () => {
		const call = deferred()
		const onconfirm = vi.fn(() => call.promise)
		renderHost(onconfirm)
		await userEvent.click(sendButton())
		await userEvent.click(confirmButton())
		expect(sendButton()).toHaveAttribute('aria-busy', 'true')

		await userEvent.click(sendButton())

		expect(queryConfirmButton()).toBeNull()
		expect(onconfirm).toHaveBeenCalledTimes(1)
	})

	it('clears the busy mark when the call settles', async () => {
		const call = deferred()
		const onconfirm = vi.fn(() => call.promise)
		renderHost(onconfirm)
		await userEvent.click(sendButton())
		await userEvent.click(confirmButton())

		call.settle('failed')

		await waitFor(() => {
			expect(sendButton()).toHaveAttribute('aria-busy', 'false')
		})
	})

	it('holds the check for 500 ms after a success, then idles', async () => {
		vi.useFakeTimers()
		const onconfirm = succeeding()
		const { container } = renderHost(onconfirm, false)

		await fireEvent.click(sendButton())
		await vi.advanceTimersByTimeAsync(0)
		expect(container.querySelector('svg'), 'the check shows after a success').not.toBeNull()

		await vi.advanceTimersByTimeAsync(DONE_MS)

		expect(container.querySelector('svg')).toBeNull()
		expect(sendButton()).toHaveAttribute('aria-busy', 'false')
	})

	it('idles at once when the group was busy and nothing was sent', async () => {
		const onconfirm = vi.fn(() => undefined)
		const { container } = renderHost(onconfirm, false)

		await userEvent.click(sendButton())

		expect(onconfirm).toHaveBeenCalledTimes(1)
		expect(sendButton()).toHaveAttribute('aria-busy', 'false')
		expect(container.querySelector('svg')).toBeNull()
	})

	it('sends on one press when no confirm is required', async () => {
		const onconfirm = succeeding()
		renderHost(onconfirm, false)

		await userEvent.click(sendButton())

		expect(onconfirm).toHaveBeenCalledTimes(1)
		expect(queryConfirmButton()).toBeNull()
	})

	it('holds the idle send button back with the blocked reason', async () => {
		const onconfirm = succeeding()
		renderHost(onconfirm, true, blockedMessage)

		await userEvent.click(sendButton())

		const send = sendButton()
		expect(send).toBeDisabled()
		expect(send).not.toHaveAttribute('disabled')
		expect(send).not.toHaveAttribute('aria-busy', 'true')
		expect(send).toHaveAccessibleDescription(blockedMessage)
		expect(queryConfirmButton()).toBeNull()
		expect(onconfirm).not.toHaveBeenCalled()
	})

	it('holds the armed Confirm back with the blocked reason', async () => {
		const onconfirm = succeeding()
		const { rerender } = renderHost(onconfirm)
		await userEvent.click(sendButton())

		await rerender({ blockedReason: blockedMessage })
		await userEvent.click(confirmButton())

		const confirm = confirmButton()
		expect(confirm).toBeDisabled()
		expect(confirm).not.toHaveAttribute('disabled')
		expect(confirm).toHaveAccessibleDescription(blockedMessage)
		expect(onconfirm).not.toHaveBeenCalled()
	})

	it('does not read a pending call as held back', async () => {
		const call = deferred()
		const onconfirm = vi.fn(() => call.promise)
		const { rerender } = renderHost(onconfirm, false)
		await userEvent.click(sendButton())

		await rerender({ blockedReason: blockedMessage })

		const send = sendButton()
		expect(send).toHaveAttribute('aria-busy', 'true')
		expect(send).not.toBeDisabled()
		expect(send).not.toHaveAccessibleDescription(blockedMessage)
	})

	it('leaves no timer when it unmounts with a call in flight', async () => {
		vi.useFakeTimers()
		const call = deferred()
		const onconfirm = vi.fn(() => call.promise)
		const { unmount } = renderHost(onconfirm, false)
		await fireEvent.click(sendButton())

		unmount()
		call.settle('succeeded')
		await vi.advanceTimersByTimeAsync(0)

		expect(vi.getTimerCount()).toBe(0)
	})
})
