import { render } from '@testing-library/svelte'
import { describe, expect, it } from 'vitest'

import StatusLine from '../StatusLine.svelte'
import { shownStatusText } from './fixtures/locators'

describe('<StatusLine>', () => {
	it('Renders the polite live region with no text when empty', () => {
		const { getByTestId } = render(StatusLine, { props: { text: '' } })
		const region = getByTestId('status-line')

		expect(region).toHaveAttribute('aria-live', 'polite')
		expect(region.textContent?.trim()).toBe('')
	})

	it('Shows new text in the same element after a rerender', async () => {
		const { getByTestId, rerender } = render(StatusLine, { props: { text: '' } })
		const region = getByTestId('status-line')

		await rerender({ text: 'Moving to position' })

		expect(getByTestId('status-line')).toBe(region)
		expect(region).toHaveTextContent('Moving to position')
		expect(region).toHaveAttribute('aria-live', 'polite')
	})

	it('draws a failure in red', () => {
		const { getByTestId } = render(StatusLine, {
			props: { text: 'Move failed', isFailure: true },
		})

		expect(getByTestId('status-line')).toHaveClass('text-danger-dark')
	})

	it('draws progress without red', () => {
		const { getByTestId } = render(StatusLine, { props: { text: 'Moving to position' } })

		expect(getByTestId('status-line')).not.toHaveClass('text-danger-dark')
	})

	it('keeps spoken-only text in the live region and off the screen', () => {
		const { getByTestId } = render(StatusLine, {
			props: { text: 'Stopping', isSpokenOnly: true },
		})

		expect(getByTestId('status-line')).toHaveTextContent('Stopping')
		expect(shownStatusText()).toBe('')
	})
})
