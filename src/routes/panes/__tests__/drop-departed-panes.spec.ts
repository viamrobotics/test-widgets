import type { LayoutNode } from '@viamrobotics/prime-panes'

import { describe, expect, it } from 'vitest'

import { dropDepartedPanes } from '../drop-departed-panes'
import { pane } from './fixtures/pane-node'

const base: LayoutNode<string> = {
	type: 'split',
	id: 'split',
	direction: 'row',
	ratio: 0.5,
	first: pane('a'),
	second: { type: 'stack', id: 'stack', activeId: 'c', panes: [pane('b'), pane('c')] },
}

const layout: LayoutNode<string> = {
	type: 'float',
	id: 'float',
	base,
	floats: [{ id: 'window', rect: { x: 0, y: 0, width: 10, height: 10 }, content: pane('d') }],
}

const expected: LayoutNode<string> = {
	type: 'split',
	id: 'split',
	direction: 'row',
	ratio: 0.5,
	first: pane('a'),
	second: pane('c'),
}

describe('dropDepartedPanes', () => {
	it('returns the same layout when every pane is live', () => {
		expect(dropDepartedPanes(layout, new Set(['a', 'b', 'c', 'd']))).toBe(layout)
	})

	it('removes the panes that are not live, wherever they sit', () => {
		expect(dropDepartedPanes(layout, new Set(['a', 'c']))).toEqual(expected)
	})

	it('keeps the base of a float whose only window pane is dropped', () => {
		const dropped = dropDepartedPanes(layout, new Set(['a', 'b', 'c']))

		expect(dropped).toEqual(base)
	})

	it('returns undefined for an undefined layout', () => {
		expect(dropDepartedPanes(undefined, new Set(['a']))).toBeUndefined()
	})

	it('returns undefined when no pane is live', () => {
		expect(dropDepartedPanes(layout, new Set())).toBeUndefined()
	})
})
