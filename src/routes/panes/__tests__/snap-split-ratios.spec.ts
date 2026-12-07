import type { LayoutNode, PaneNode } from '@viamrobotics/prime-panes'

import { describe, expect, it } from 'vitest'

import type { PaneSize } from '../layout-minimum'

import { snapSplitRatios, splitRatiosKey } from '../snap-split-ratios'

const splitBox = { width: 1000, height: 600 }

function pane(id: string, minWidth: number, minHeight = 100): PaneNode<PaneSize> {
	return {
		type: 'pane',
		id,
		data: { width: minWidth, height: minHeight },
	}
}

function rowSplit(
	ratio: number,
	first: LayoutNode<PaneSize>,
	second: LayoutNode<PaneSize>
): LayoutNode<PaneSize> {
	return { type: 'split', id: 'row', direction: 'row', ratio, first, second }
}

function ownMinimum(size: PaneSize) {
	return size
}

describe('snapSplitRatios', () => {
	it('leaves a split whose sides both clear their minimums untouched', () => {
		const layout = rowSplit(0.5, pane('a', 200), pane('b', 200))

		expect(snapSplitRatios(layout, splitBox, ownMinimum)).toBe(layout)
	})

	it('pushes a first side dragged under its minimum back out to it', () => {
		const layout = rowSplit(0.1, pane('a', 250), pane('b', 200))

		expect(snapSplitRatios(layout, splitBox, ownMinimum)).toMatchObject({ ratio: 0.25 })
	})

	it('pulls a second side dragged under its minimum back out to it', () => {
		const layout = rowSplit(0.95, pane('a', 200), pane('b', 300))

		expect(snapSplitRatios(layout, splitBox, ownMinimum)).toMatchObject({ ratio: 0.7 })
	})

	it('keeps the ratio and leaves the bodies to scroll when the box fits neither minimum pair', () => {
		const layout = rowSplit(0.1, pane('a', 700), pane('b', 700))

		expect(snapSplitRatios(layout, splitBox, ownMinimum)).toBe(layout)
	})

	it('sizes a stack by its widest pane', () => {
		const layout = rowSplit(
			0.1,
			{ type: 'stack', id: 'stack', activeId: 'a', panes: [pane('a', 100), pane('b', 400)] },
			pane('c', 100)
		)

		expect(snapSplitRatios(layout, splitBox, ownMinimum)).toMatchObject({ ratio: 0.4 })
	})

	it('snaps a nested column split against the height its parent gives it', () => {
		const column: LayoutNode<PaneSize> = {
			type: 'split',
			id: 'column',
			direction: 'column',
			ratio: 0.9,
			first: pane('top', 100, 100),
			second: pane('bottom', 100, 120),
		}

		const snapped = snapSplitRatios(rowSplit(0.5, pane('a', 100), column), splitBox, ownMinimum)

		expect(snapped).toMatchObject({ second: { ratio: 0.8 } })
	})

	it('snaps the base and the windows of a float, sizing a window by its rect', () => {
		const float: LayoutNode<PaneSize> = {
			type: 'float',
			id: 'float',
			base: rowSplit(0.1, pane('a', 250), pane('b', 200)),
			floats: [
				{
					id: 'window',
					rect: { x: 0, y: 0, width: 800, height: 300 },
					content: rowSplit(0.1, pane('c', 400), pane('d', 100)),
				},
			],
		}

		expect(snapSplitRatios(float, splitBox, ownMinimum)).toMatchObject({
			base: { ratio: 0.25 },
			floats: [{ content: { ratio: 0.5 } }],
		})
	})

	it('keeps the ratio in a box that is not measured yet', () => {
		const layout = rowSplit(0.1, pane('a', 250), pane('b', 200))

		expect(snapSplitRatios(layout, { width: 0, height: 0 }, ownMinimum)).toBe(layout)
	})

	it('leaves the input layout unchanged when it snaps a ratio', () => {
		const layout = rowSplit(0.1, pane('a', 250), pane('b', 200))

		snapSplitRatios(layout, splitBox, ownMinimum)

		expect(layout).toEqual(rowSplit(0.1, pane('a', 250), pane('b', 200)))
	})
})

describe('splitRatiosKey', () => {
	it('is empty for an undefined layout and for a pane', () => {
		expect([splitRatiosKey(undefined), splitRatiosKey(pane('a', 100))]).toEqual(['', ''])
	})

	it("holds each split's id and ratio in tree order", () => {
		const layout = rowSplit(0.3, pane('a', 100), {
			type: 'split',
			id: 'column',
			direction: 'column',
			ratio: 0.6,
			first: pane('b', 100),
			second: pane('c', 100),
		})

		expect(splitRatiosKey(layout)).toBe('row:0.3(,column:0.6(,))')
	})

	it('holds the base and each window of a float', () => {
		const float: LayoutNode<PaneSize> = {
			type: 'float',
			id: 'float',
			base: rowSplit(0.3, pane('a', 100), pane('b', 100)),
			floats: [
				{
					id: 'window',
					rect: { x: 0, y: 0, width: 10, height: 10 },
					content: rowSplit(0.7, pane('c', 100), pane('d', 100)),
				},
			],
		}

		expect(splitRatiosKey(float)).toBe('row:0.3(,)[row:0.7(,)]')
	})

	it('differs when only a ratio differs', () => {
		const a = rowSplit(0.3, pane('a', 100), pane('b', 100))
		const b = rowSplit(0.4, pane('a', 100), pane('b', 100))

		expect(splitRatiosKey(a)).not.toBe(splitRatiosKey(b))
	})
})
