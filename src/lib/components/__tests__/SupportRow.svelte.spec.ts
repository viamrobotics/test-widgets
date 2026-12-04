import { render, screen } from '@testing-library/svelte'
import { describe, expect, it } from 'vitest'

import Subject from '../SupportRow.svelte'

const rowText = (name: string) =>
	screen.getByRole('group', { name }).textContent.replaceAll(/\s+/gu, ' ').trim()

describe('SupportRow', () => {
	it('reads Supported for a supported feature, named by its label', () => {
		render(Subject, { props: { label: 'Position', isSupported: true } })

		expect(rowText('Position')).toBe('Supported')
	})

	it('reads Not supported for an unsupported feature', () => {
		render(Subject, { props: { label: 'Position', isSupported: false } })

		expect(rowText('Position')).toBe('Not supported')
	})

	it('draws a dash and no dot while the support is unknown', () => {
		const { container } = render(Subject, { props: { label: 'Position', isSupported: undefined } })

		expect(rowText('Position')).toBe('-')
		expect(container.querySelector('.status-dot')).toBeNull()
	})

	it.each([
		[true, 'status-dot-success'],
		[false, 'status-dot-disabled'],
	])('draws the dot for isSupported %s in its state color', (isSupported, stateClass) => {
		const { container } = render(Subject, { props: { label: 'Position', isSupported } })

		expect(
			container.querySelector('.status-dot'),
			`the dot carries prime-ui's ${stateClass} class`
		).toHaveClass(stateClass)
	})

	it('hides the dot from a screen reader, since the text beside it says the same', () => {
		const { container } = render(Subject, { props: { label: 'Position', isSupported: true } })

		expect(screen.queryByRole('img')).not.toBeInTheDocument()
		expect(container.querySelector('.status-dot')).toHaveAttribute('aria-hidden', 'true')
	})
})
