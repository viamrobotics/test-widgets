import type { LayoutNode, PaneNode } from '@viamrobotics/prime-panes'

import { describe, expect, it } from 'vitest'

import { floatEntryHolding, hasPane } from '../pane-location'

const pane = (id: string): PaneNode<string> => ({ type: 'pane', id, data: id })

const rect = { x: 0, y: 0, width: 10, height: 10 }

const innerFloat: LayoutNode<string> = {
	type: 'float',
	id: 'inner',
	base: pane('inner-base'),
	floats: [{ id: 'inner-window', rect, content: pane('nested') }],
}

const layout: LayoutNode<string> = {
	type: 'float',
	id: 'float',
	base: {
		type: 'split',
		id: 'split',
		direction: 'row',
		ratio: 0.5,
		first: pane('docked'),
		second: {
			type: 'stack',
			id: 'stack',
			activeId: 'tab-a',
			panes: [pane('tab-a'), pane('tab-b')],
		},
	},
	floats: [
		{ id: 'window', rect, content: pane('floating') },
		{ id: 'outer-window', rect, content: innerFloat },
	],
}

describe('hasPane', () => {
	it.each(['docked', 'tab-a', 'tab-b', 'floating', 'inner-base', 'nested'])(
		'finds the pane %s',
		(paneId) => {
			expect(hasPane(layout, paneId)).toBe(true)
		}
	)

	it('does not find a pane the layout lacks', () => {
		expect(hasPane(layout, 'missing')).toBe(false)
	})

	it('finds nothing in an undefined layout', () => {
		expect(hasPane(undefined, 'docked')).toBe(false)
	})
})

describe('floatEntryHolding', () => {
	it.each([
		['floating', 'window'],
		['nested', 'inner-window'],
		['inner-base', 'outer-window'],
	])('names the window holding the pane %s', (paneId, entryId) => {
		expect(floatEntryHolding(layout, paneId)).toBe(entryId)
	})

	it.each(['docked', 'tab-a', 'missing'])('names no window for the pane %s', (paneId) => {
		expect(floatEntryHolding(layout, paneId)).toBeUndefined()
	})

	it('names no window in an undefined layout', () => {
		expect(floatEntryHolding(undefined, 'floating')).toBeUndefined()
	})
})
