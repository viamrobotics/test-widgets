import '../../../app.css'

import { render, screen } from '@testing-library/svelte'
import { describe, expect, it } from 'vitest'

import type { JogMoveStatus } from '../jog-move'

import JogReadout from '../JogReadout.svelte'

const jogValue = 25

const readoutProps = {
	value: jogValue,
	unit: 'mm',
	formatValue: (value: number) => value.toFixed(2),
}

function numberBox() {
	const { x, y, height } = screen.getByText('25.00').getBoundingClientRect()
	return { x, y, height }
}

describe('JogReadout', () => {
	it.each<JogMoveStatus>(['queuing', 'sending', 'sent', 'failed'])(
		'draws a %s move of the same number exactly where the idle readout draws it',
		async (status) => {
			const { rerender } = render(JogReadout, { ...readoutProps, move: undefined })
			await document.fonts.ready
			const idle = numberBox()

			await rerender({ move: { target: jogValue, status } })

			expect(numberBox(), 'number box after the badge replaces the readout').toEqual(idle)
		}
	)

	it('shows the target in place of the value while a move shows', () => {
		render(JogReadout, { ...readoutProps, move: { target: 30, status: 'sending' } })

		expect(screen.getByTestId('jog-move').textContent.trim()).toBe('30.00 mm')
	})

	it('leaves the idle value readable to a screen reader', () => {
		render(JogReadout, { ...readoutProps, move: undefined })

		expect(screen.getByText('25.00').closest('[aria-hidden="true"]')).toBeNull()
	})

	it('hides the badge from a screen reader, since the row announces the move itself', () => {
		render(JogReadout, { ...readoutProps, move: { target: jogValue, status: 'sent' } })

		expect(screen.getByTestId('jog-move')).toHaveAttribute('aria-hidden', 'true')
	})
})
