import { render, screen } from '@testing-library/svelte'
import { describe, expect, it } from 'vitest'

import Subject from '../HistoryLine.svelte'

const renderPoints = (samples: number[], capacity = 5) => {
	render(Subject, { props: { samples, capacity } })
	return screen.getByTestId('history-line-polyline').getAttribute('points') ?? ''
}

describe('HistoryLine', () => {
	it('draws no points for an empty run', () => {
		expect(renderPoints([])).toBe('')
	})

	it('draws one finite point at the left for a single sample', () => {
		expect(renderPoints([4])).toBe('0,10')
	})

	it('draws a flat run on one horizontal line', () => {
		expect(renderPoints([3, 3, 3])).toBe('0,10 25,10 50,10')
	})

	it('scales a varied run to its own range, left to right', () => {
		expect(renderPoints([1, 5, 3], 3)).toBe('0,19 50,1 100,10')
	})

	it('keeps spacing by capacity when there are more samples than slots', () => {
		expect(renderPoints([1, 2, 3], 2)).toBe('0,19 100,10 200,1')
	})

	it('spaces samples one full width apart for a capacity of one', () => {
		expect(renderPoints([1, 2], 1)).toBe('0,19 100,1')
	})

	it('is hidden from assistive technology', () => {
		render(Subject, { props: { samples: [1, 2], capacity: 5 } })

		expect(screen.getByTestId('history-line-polyline').closest('svg')).toHaveAttribute(
			'aria-hidden',
			'true'
		)
	})
})
