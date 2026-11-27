import type { LayoutNode, PaneNode } from '@viamrobotics/prime-panes'

import { describe, expect, it } from 'vitest'

import { layoutMinimum, type PaneSize } from '../layout-minimum'

const pane = (id: string): PaneNode<string> => ({ type: 'pane', id, data: id })

const PLAIN_HEIGHT = 100
const STACKED_HEIGHT = 111

const paneMinimum = (_id: string, isStacked: boolean): PaneSize => ({
	width: 200,
	height: isStacked ? STACKED_HEIGHT : PLAIN_HEIGHT,
})

const widePaneMinimum = (id: string, isStacked: boolean): PaneSize => {
	const size = paneMinimum(id, isStacked)
	return id === 'wide' ? { width: 500, height: 40 } : size
}

describe('layoutMinimum', () => {
	it('asks for a lone pane without the tab strip', () => {
		expect(layoutMinimum(pane('a'), paneMinimum)).toEqual({ width: 200, height: 100 })
	})

	it('asks for each pane of a stack with the tab strip', () => {
		const stack: LayoutNode<string> = {
			type: 'stack',
			id: 'stack',
			activeId: 'a',
			panes: [pane('a'), pane('b')],
		}

		expect(layoutMinimum(stack, paneMinimum)).toEqual({ width: 200, height: 111 })
	})

	it('adds a stack under a pane along the column', () => {
		const split: LayoutNode<string> = {
			type: 'split',
			id: 'split',
			direction: 'column',
			ratio: 0.5,
			first: pane('a'),
			second: { type: 'stack', id: 'stack', activeId: 'b', panes: [pane('b'), pane('c')] },
		}

		expect(layoutMinimum(split, paneMinimum)).toEqual({ width: 200, height: 211 })
	})

	it('adds widths along a row split and takes the larger height', () => {
		const split: LayoutNode<string> = {
			type: 'split',
			id: 'split',
			direction: 'row',
			ratio: 0.5,
			first: pane('a'),
			second: pane('wide'),
		}

		expect(layoutMinimum(split, widePaneMinimum)).toEqual({ width: 700, height: 100 })
	})

	it('asks a float for its base alone', () => {
		const float: LayoutNode<string> = {
			type: 'float',
			id: 'float',
			base: pane('a'),
			floats: [
				{ id: 'window', rect: { x: 0, y: 0, width: 10, height: 10 }, content: pane('wide') },
			],
		}

		expect(layoutMinimum(float, widePaneMinimum)).toEqual({ width: 200, height: 100 })
	})

	it('asks nothing of an undefined layout', () => {
		expect(layoutMinimum(undefined, paneMinimum)).toEqual({ width: 0, height: 0 })
	})

	it('asks nothing of an empty stack', () => {
		const stack: LayoutNode<string> = { type: 'stack', id: 'stack', activeId: '', panes: [] }

		expect(layoutMinimum(stack, paneMinimum)).toEqual({ width: 0, height: 0 })
	})

	it('takes the largest of unequal stack panes on each axis', () => {
		const stack: LayoutNode<string> = {
			type: 'stack',
			id: 'stack',
			activeId: 'a',
			panes: [pane('a'), pane('wide')],
		}

		expect(layoutMinimum(stack, widePaneMinimum)).toEqual({ width: 500, height: 111 })
	})
})
