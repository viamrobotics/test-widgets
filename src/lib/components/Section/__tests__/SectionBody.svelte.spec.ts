import '../../../../app.css'

import { render, screen } from '@testing-library/svelte'
import { describe, expect, it } from 'vitest'

import Subject from './SectionBody.spec.svelte'

function topOffset(element: Element) {
	return element.getBoundingClientRect().top
}

describe('<Section.Body skeleton>', () => {
	it('keeps the children mounted with no progress bar during the first load', () => {
		render(Subject, { isLoading: true, skeleton: true })

		expect(screen.getByText('Position')).toBeInTheDocument()
		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
	})

	it.each([
		{ isLoading: true, busy: 'true' },
		{ isLoading: false, busy: 'false' },
	])('marks the children busy as "$busy" when isLoading is $isLoading', ({ isLoading, busy }) => {
		render(Subject, { isLoading, skeleton: true })

		expect(screen.getByText('Position').closest('[aria-busy]')).toHaveAttribute('aria-busy', busy)
	})
})

describe('<Section.Body> without skeleton', () => {
	it('keeps the children drawn under a progress bar during the first load', () => {
		render(Subject, { isLoading: true, skeleton: false })

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
		expect(screen.getByText('Position').closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
	})

	it('shows the children with no progress bar once loaded', () => {
		render(Subject, { isLoading: false, skeleton: false })

		expect(screen.getByText('Position')).toBeInTheDocument()
		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
		expect(screen.getByText('Position').closest('[aria-busy]')).toHaveAttribute(
			'aria-busy',
			'false'
		)
	})
})

describe('<Section.Body> loading bar layout', () => {
	it('pins the bar out of flow while loading', async () => {
		render(Subject, { isLoading: true, skeleton: false })
		await document.fonts.ready

		const pinned = screen.getByRole('progressbar', { name: 'Loading' }).parentElement
		if (!pinned) throw new Error('No element around the bar')

		expect(getComputedStyle(pinned).position).toBe('absolute')
	})

	it('keeps the children where they are when the load ends', async () => {
		const { rerender } = render(Subject, { isLoading: true, skeleton: false })
		await document.fonts.ready
		const loadingTop = topOffset(screen.getByText('Position'))

		await rerender({ isLoading: false, skeleton: false })

		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
		expect(
			topOffset(screen.getByText('Position')),
			'the children top while the bar was drawn'
		).toBe(loadingTop)
	})

	it('draws the bar inside the section, at its top edge', async () => {
		render(Subject, { isLoading: true, skeleton: false })
		await document.fonts.ready

		const bar = screen.getByRole('progressbar', { name: 'Loading' })
		const section = bar.closest('section')
		if (!section) throw new Error('No section around the bar')

		expect(topOffset(bar), 'the section top edge').toBe(topOffset(section))
	})
})

describe('<Section.Body> when a child throws', () => {
	it.each([{ skeleton: true }, { skeleton: false }])(
		'contains the error to its boundary with skeleton $skeleton',
		({ skeleton }) => {
			render(Subject, { isLoading: false, skeleton, throws: true })

			expect(screen.getByText(/something went wrong/iu)).toBeInTheDocument()
		}
	)
})
