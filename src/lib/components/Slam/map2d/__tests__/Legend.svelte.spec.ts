import '../../../../../app.css'

import { render, screen } from '@testing-library/svelte'
import { themeColor } from '@viamrobotics/tailwind-config/theme-color'
import { describe, expect, it } from 'vitest'

import Subject from '../Legend.svelte'
import { MAP_COLOR_TOKENS } from '../map-color-tokens'

const dotBeside = (label: string) => {
	const dot = screen.getByText(label).previousElementSibling
	if (!(dot instanceof HTMLElement)) throw new Error(`No dot beside ${label}`)
	return dot
}

describe('SlamMap2D Legend', () => {
	it('names the x and y axes', () => {
		render(Subject)

		expect(screen.getByText('x axis')).toBeInTheDocument()
		expect(screen.getByText('y axis')).toBeInTheDocument()
	})

	it('draws the x axis dot in the danger token and the y axis dot in the success token', () => {
		render(Subject)

		expect(dotBeside('x axis').style.backgroundColor).toBe('var(--color-danger-bright)')
		expect(dotBeside('y axis').style.backgroundColor).toBe('var(--color-success-bright)')
	})

	it.each(Object.entries(MAP_COLOR_TOKENS))(
		'has the app stylesheet declare the %s token as a color',
		(_name, token) => {
			expect(themeColor(token), `${token} is not declared by the app stylesheet`).toMatch(
				/^#[\da-f]{3,8}$/iu
			)
		}
	)

	it('hides the dots, since the text names each axis', () => {
		render(Subject)

		expect(dotBeside('x axis')).toHaveAttribute('aria-hidden', 'true')
		expect(dotBeside('y axis')).toHaveAttribute('aria-hidden', 'true')
	})
})
