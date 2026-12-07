import { describe, expect, it } from 'vitest'

import { choosePositionLayout, type PositionLayout } from '../position-layout'

const widths = { beside: 200, under: 140 }

const rows: LayoutRow[] = [
	{ room: 300, current: 'select', expected: 'beside' },
	{ room: 170, current: 'select', expected: 'under' },
	{ room: 100, current: 'beside', expected: 'select' },
	{ room: 200, current: 'beside', expected: 'beside' },
	{ room: 200, current: 'under', expected: 'under' },
	{ room: 204, current: 'under', expected: 'beside' },
	{ room: 140, current: 'under', expected: 'under' },
	{ room: 143, current: 'select', expected: 'select' },
	{ room: 150, current: 'beside', expected: 'under' },
	{ room: 130, current: 'under', expected: 'select' },
]

interface LayoutRow {
	room: number
	current: PositionLayout
	expected: PositionLayout
}

describe('choosePositionLayout', () => {
	it.each(rows)('picks $expected at $room px from $current', ({ room, current, expected }) => {
		expect(choosePositionLayout(widths, room, current)).toBe(expected)
	})
})
