import type { LayoutNode, PaneNode } from '@viamrobotics/prime-panes'

import { describe, expect, it } from 'vitest'

import { layoutPanes } from '../layout-panes'

const pane = (id: string): PaneNode<string> => ({ type: 'pane', id, data: id })

const layout: LayoutNode<string> = {
	type: 'float',
	id: 'float',
	base: {
		type: 'split',
		id: 'split',
		direction: 'row',
		ratio: 0.5,
		first: pane('a'),
		second: { type: 'stack', id: 'stack', activeId: 'c', panes: [pane('b'), pane('c')] },
	},
	floats: [{ id: 'window', rect: { x: 0, y: 0, width: 10, height: 10 }, content: pane('d') }],
}

describe('layoutPanes', () => {
	it('lists panes in tree order, a float window after its base', () => {
		expect(layoutPanes(layout).map(({ pane: { id } }) => id)).toEqual(['a', 'b', 'c', 'd'])
	})

	it('marks the hidden tab of a stack as not shown', () => {
		expect(layoutPanes(layout).map(({ isShown }) => isShown)).toEqual([true, false, true, true])
	})

	it('lists nothing for an undefined layout', () => {
		expect(layoutPanes(undefined)).toEqual([])
	})

	it('shows the first tab of a stack whose active id names none', () => {
		const stack: LayoutNode<string> = {
			type: 'stack',
			id: 'stack',
			activeId: 'missing',
			panes: [pane('b'), pane('c')],
		}

		expect(layoutPanes(stack).map(({ isShown }) => isShown)).toEqual([true, false])
	})
})
