import { describe, expect, it } from 'vitest'

import { isBackdropHidden, isObjectHidden } from '../object-focus.ts'

describe('isObjectHidden', () => {
	it.each([
		{ focusedIndex: undefined, index: 0, hidden: false },
		{ focusedIndex: undefined, index: 2, hidden: false },
		{ focusedIndex: 1, index: 1, hidden: false },
		{ focusedIndex: 1, index: 0, hidden: true },
		{ focusedIndex: 1, index: 2, hidden: true },
		{ focusedIndex: 0, index: 0, hidden: false },
		{ focusedIndex: 0, index: 1, hidden: true },
	])(
		'is $hidden for object $index with $focusedIndex in focus',
		({ focusedIndex, index, hidden }) => {
			expect(isObjectHidden(focusedIndex, index)).toBe(hidden)
		}
	)
})

describe('isBackdropHidden', () => {
	it.each([
		{ focusedIndex: undefined, hidden: false },
		{ focusedIndex: 0, hidden: true },
		{ focusedIndex: 3, hidden: true },
	])('is $hidden with $focusedIndex in focus', ({ focusedIndex, hidden }) => {
		expect(isBackdropHidden(focusedIndex)).toBe(hidden)
	})
})
