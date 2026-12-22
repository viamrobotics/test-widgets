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

describe('<Section.Body> loading bar under a heading', () => {
	const loading = { isLoading: true, skeleton: false, hasHeading: true }

	it.each([
		{ above: 'the heading', hasSubheading: false, lastLine: 'Quick move' },
		{ above: 'the subheading', hasSubheading: true, lastLine: 'Move continuously' },
	])('sits between $above and the body, clear of both', async ({ hasSubheading, lastLine }) => {
		render(Subject, { ...loading, hasSubheading })
		await document.fonts.ready

		const bar = screen.getByRole('progressbar', { name: 'Loading' }).getBoundingClientRect()

		expect(bar.top, `the bottom of ${lastLine}`).toBeGreaterThanOrEqual(
			screen.getByText(lastLine).getBoundingClientRect().bottom
		)
		expect(bar.bottom, 'the top of the body').toBeLessThanOrEqual(
			topOffset(screen.getByText('Position'))
		)
	})

	it('spans the width of the section', async () => {
		render(Subject, loading)
		await document.fonts.ready

		const bar = screen.getByRole('progressbar', { name: 'Loading' })
		const section = bar.closest('section')
		if (!section) throw new Error('No section around the bar')

		expect(bar.getBoundingClientRect().left).toBe(section.getBoundingClientRect().left)
		expect(bar.getBoundingClientRect().width).toBe(section.getBoundingClientRect().width)
	})

	it('moves neither the heading nor the body, and resizes nothing, when the load ends', async () => {
		const { rerender } = render(Subject, loading)
		await document.fonts.ready
		const section = screen.getByText('Position').closest('section')
		if (!section) throw new Error('No section around the body')
		const measure = () => ({
			heading: topOffset(screen.getByText('Quick move')),
			body: topOffset(screen.getByText('Position')),
			height: section.getBoundingClientRect().height,
		})
		const whileLoading = measure()

		await rerender({ ...loading, isLoading: false })

		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
		expect(measure()).toEqual(whileLoading)
	})

	it('draws no bar for a skeleton body', () => {
		render(Subject, { ...loading, skeleton: true })

		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
	})
})

describe('<Section.Body> loading bar with no heading', () => {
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
