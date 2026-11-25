import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { tick } from 'svelte'
import { describe, expect, it } from 'vitest'

import Host from './__fixtures__/HeldBackHost.svelte'

const REASON = 'Enter a pin.'

const button = () => screen.getByRole('button', { name: 'Execute' })

describe('HeldBack', () => {
	it('leaves the button enabled and undescribed with no reason', () => {
		render(Host, { reason: undefined })

		expect(button()).toBeEnabled()
		expect(button()).not.toHaveAttribute('aria-describedby')
	})

	it('reads the button as disabled without the disabled attribute, so it keeps focus', () => {
		render(Host, { reason: REASON })

		button().focus()

		expect(button()).toHaveAttribute('aria-disabled', 'true')
		expect(button()).not.toHaveAttribute('disabled')
		expect(button()).toHaveFocus()
	})

	it('describes the button with the reason', () => {
		render(Host, { reason: REASON })

		expect(button()).toHaveAccessibleDescription(REASON)
	})

	it('draws no hidden copy when an element already shows the reason', () => {
		render(Host, { reason: REASON, reasonId: 'shown-reason' })

		expect(screen.getAllByText(REASON)).toHaveLength(1)
		expect(button()).toHaveAccessibleDescription(REASON)
	})

	it('shows the reason in a tooltip when the button takes focus', async () => {
		render(Host, { reason: REASON })

		await fireEvent.focusIn(button())

		expect(await screen.findByRole('tooltip')).toHaveTextContent(REASON)
	})

	it('shows the reason in a tooltip when the pointer rests on the button', async () => {
		const user = userEvent.setup()
		render(Host, { reason: REASON })

		await user.hover(button())

		expect(await screen.findByRole('tooltip')).toHaveTextContent(REASON)
	})

	it('reads the reason once while the tooltip is open', async () => {
		render(Host, { reason: REASON })

		await fireEvent.focusIn(button())
		await screen.findByRole('tooltip')

		expect(screen.getAllByText(REASON)).toHaveLength(1)
		expect(button()).toHaveAccessibleDescription(REASON)
	})

	it('describes the button with the hidden reason again once the tooltip closes', async () => {
		render(Host, { reason: REASON })
		await fireEvent.focusIn(button())
		await screen.findByRole('tooltip')

		await fireEvent.focusOut(button())

		expect(button()).toHaveAccessibleDescription(REASON)
		const describedBy = button().getAttribute('aria-describedby') ?? ''
		expect(document.querySelector(`#${CSS.escape(describedBy)}`)).toHaveClass('sr-only')
	})

	it('closes the tooltip on Escape', async () => {
		const user = userEvent.setup()
		render(Host, { reason: REASON })
		await fireEvent.focusIn(button())
		await screen.findByRole('tooltip')

		await user.keyboard('{Escape}')

		const describedBy = button().getAttribute('aria-describedby') ?? ''
		expect(document.querySelector(`#${CSS.escape(describedBy)}`)).toHaveClass('sr-only')
	})

	it('restores the button with no description when the reason clears while the tooltip is open', async () => {
		const { rerender } = render(Host, { reason: REASON })
		await fireEvent.focusIn(button())
		await screen.findByRole('tooltip')

		await rerender({ reason: undefined })
		await tick()

		expect(screen.queryByRole('tooltip')?.dataset.state ?? 'closed').toBe('closed')
		expect(button()).toBeEnabled()
		expect(button()).not.toHaveAttribute('aria-disabled')
		expect(button()).toHaveAccessibleDescription('')
		expect(button()).not.toHaveAttribute('aria-describedby')
	})

	it('describes the button with the new reason when the reason changes', async () => {
		const { rerender } = render(Host, { reason: REASON })

		await rerender({ reason: 'Wait for the move to finish.' })

		expect(button()).toHaveAccessibleDescription('Wait for the move to finish.')
	})
})
