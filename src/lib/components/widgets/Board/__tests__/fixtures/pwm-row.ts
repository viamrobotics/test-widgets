import { screen } from '@testing-library/svelte'
import { MARGIN_FLOOR_PX } from '#lib/components/__tests__/fixtures/margin-floor.js'
import { expect } from 'vitest'

import { PWM_ROW_PX } from '../../pwm-breakpoints'

function sharesALine(first: HTMLElement, second: HTMLElement) {
	const firstBox = first.getBoundingClientRect()
	const secondBox = second.getBoundingClientRect()
	return firstBox.top < secondBox.bottom && secondBox.top < firstBox.bottom
}

function rowHolding(first: HTMLElement, second: HTMLElement) {
	let row = second.parentElement
	while (row !== null && !row.contains(first)) row = row.parentElement
	if (row === null) throw new Error('The two fields share no row')
	return row
}

/**
 * The widths a PWM row spec renders at, `MARGIN_FLOOR_PX` either side of `PWM_ROW_PX`, with
 * whether the Pin field and the value field share a line there.
 */
export const PWM_ROW_CASES = [
	{ side: 'below', width: PWM_ROW_PX - MARGIN_FLOOR_PX, onOneLine: false },
	{ side: 'above', width: PWM_ROW_PX + MARGIN_FLOOR_PX, onOneLine: true },
]

/** Asserts whether the Pin field and `valueField` share a line. */
export function expectPinBeside(valueField: HTMLElement, onOneLine: boolean) {
	const pin = screen.getByRole('textbox', { name: 'Pin' })
	expect(sharesALine(pin, valueField), 'Pin and the value field on one line').toBe(onOneLine)
}

/**
 * Asserts that the Pin field and `valueField` still sit on one row with nothing overflowing when
 * the row is `MARGIN_FLOOR_PX` narrower than `PWM_ROW_PX`. Render at `PWM_ROW_PX` first, so the
 * row is in its one-line layout.
 */
export function expectPwmRowMargin(valueField: HTMLElement) {
	const pin = screen.getByRole('textbox', { name: 'Pin' })
	const row = rowHolding(pin, valueField)
	const narrowed = PWM_ROW_PX - MARGIN_FLOOR_PX
	row.style.width = `${String(narrowed)}px`
	const overflow = row.scrollWidth - row.clientWidth
	row.style.width = ''

	expect(
		overflow,
		`the Pin row overflows by ${String(overflow)} px at ${String(narrowed)} px, the ${String(MARGIN_FLOOR_PX)} px margin floor under its ${String(PWM_ROW_PX)} px row width`
	).toBeLessThanOrEqual(0)
}
