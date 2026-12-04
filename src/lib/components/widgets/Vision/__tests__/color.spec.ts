import { describe, expect, it } from 'vitest'

import { colors, labelToColor, lightTextColors } from '../color.ts'

describe('labelToColor', () => {
	it.each([
		{ label: 'Wagyu', color: '#965635' },
		{ label: 'Caviar', color: '#808026' },
		{ label: 'Matsutake', color: '#52B4E6' },
	])('gives $label the color $color', ({ label, color }) => {
		expect(labelToColor(label)).toBe(color)
	})

	it('gives a label the same color on every call', () => {
		expect(labelToColor('Wagyu'), 'second call').toBe(labelToColor('Wagyu'))
	})

	it('gives an empty label a color from the palette', () => {
		expect(colors).toContain(labelToColor(''))
	})
})

describe('lightTextColors', () => {
	it('holds only palette colors', () => {
		const palette = new Set<string>(colors)
		expect(lightTextColors.filter((color) => !palette.has(color))).toEqual([])
	})

	it('holds the color of Wagyu and not the color of Matsutake', () => {
		expect(lightTextColors).toContain(labelToColor('Wagyu'))
		expect(lightTextColors).not.toContain(labelToColor('Matsutake'))
	})
})
