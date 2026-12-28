import '../../../app.css'

import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { executeButton } from '#lib/components/__tests__/fixtures/locators.js'
import { tick } from 'svelte'
import { describe, expect, it } from 'vitest'

import Host from './fixtures/HeldBackHost.svelte'
import RowHost from './fixtures/HeldBackRowHost.svelte'

const reason = 'Enter a pin.'

function centerY(element: HTMLElement) {
	const { top, height } = element.getBoundingClientRect()
	return top + height / 2
}

describe('HeldBack', () => {
	it('keeps the button on the center line of a field beside it in a flex row', async () => {
		render(RowHost)
		await document.fonts.ready

		expect(centerY(executeButton())).toBeCloseTo(
			centerY(screen.getByRole('textbox', { name: 'Pin' })),
			0
		)
	})

	it('leaves the button enabled and undescribed with no reason', () => {
		render(Host, { reason: undefined })

		expect(executeButton()).toBeEnabled()
		expect(executeButton()).not.toHaveAttribute('aria-describedby')
	})

	it('reads the button as disabled without the disabled attribute, so it keeps focus', () => {
		render(Host, { reason })

		executeButton().focus()

		expect(executeButton()).toHaveAttribute('aria-disabled', 'true')
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(executeButton()).toHaveFocus()
	})

	it('describes the button with the reason', () => {
		render(Host, { reason })

		expect(executeButton()).toHaveAccessibleDescription(reason)
	})

	it('draws no hidden copy when an element already shows the reason', () => {
		render(Host, { reason, reasonId: 'shown-reason' })

		expect(screen.getAllByText(reason)).toHaveLength(1)
		expect(executeButton()).toHaveAccessibleDescription(reason)
	})

	it('shows the reason in a tooltip when the button takes focus', async () => {
		render(Host, { reason })

		await fireEvent.focusIn(executeButton())

		expect(await screen.findByRole('tooltip')).toHaveTextContent(reason)
	})

	it('shows the reason in a tooltip when the pointer rests on the button', async () => {
		const user = userEvent.setup()
		render(Host, { reason })

		await user.hover(executeButton())

		expect(await screen.findByRole('tooltip')).toHaveTextContent(reason)
	})

	it('reads the reason once while the tooltip is open', async () => {
		render(Host, { reason })

		await fireEvent.focusIn(executeButton())
		await screen.findByRole('tooltip')

		expect(screen.getAllByText(reason)).toHaveLength(1)
		expect(executeButton()).toHaveAccessibleDescription(reason)
	})

	it('describes the button with the hidden reason again once the tooltip closes', async () => {
		render(Host, { reason })
		await fireEvent.focusIn(executeButton())
		await screen.findByRole('tooltip')

		await fireEvent.focusOut(executeButton())

		expect(executeButton()).toHaveAccessibleDescription(reason)
		const describedBy = executeButton().getAttribute('aria-describedby') ?? ''
		expect(document.querySelector(`#${CSS.escape(describedBy)}`)).toHaveClass('sr-only')
	})

	it('closes the tooltip on Escape', async () => {
		const user = userEvent.setup()
		render(Host, { reason })
		await fireEvent.focusIn(executeButton())
		await screen.findByRole('tooltip')

		await user.keyboard('{Escape}')

		const describedBy = executeButton().getAttribute('aria-describedby') ?? ''
		expect(document.querySelector(`#${CSS.escape(describedBy)}`)).toHaveClass('sr-only')
	})

	it('restores the button with no description when the reason clears while the tooltip is open', async () => {
		const { rerender } = render(Host, { reason })
		await fireEvent.focusIn(executeButton())
		await screen.findByRole('tooltip')

		await rerender({ reason: undefined })
		await tick()

		expect(screen.queryByRole('tooltip')?.dataset.state ?? 'closed').toBe('closed')
		expect(executeButton()).toBeEnabled()
		expect(executeButton()).not.toHaveAttribute('aria-disabled')
		expect(executeButton()).toHaveAccessibleDescription('')
		expect(executeButton()).not.toHaveAttribute('aria-describedby')
	})

	it('describes the button with the new reason when the reason changes', async () => {
		const { rerender } = render(Host, { reason })

		await rerender({ reason: 'Wait for the move to finish.' })

		expect(executeButton()).toHaveAccessibleDescription('Wait for the move to finish.')
	})
})
