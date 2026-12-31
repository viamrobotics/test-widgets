import '../../../app.css'

import type { ComponentProps } from 'svelte'

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { assertExists } from '#lib/assert.js'
import { describe, expect, it, vi } from 'vitest'

import type { JogMoveStatus } from '../jog-move'

import JogRow from '../JogRow.svelte'

type JogRowProps = ComponentProps<typeof JogRow>

interface JogRowCase {
	name: string
	overrides: Partial<JogRowProps>
}

function renderRow(overrides: Partial<JogRowProps> = {}) {
	const onpress = vi.fn<JogRowProps['onpress']>()
	const onrelease = vi.fn<JogRowProps['onrelease']>()
	const onseek = vi.fn<(target: number) => void>()
	const onseekend = vi.fn<() => void>()
	const { rerender } = render(JogRow, {
		label: 'Axis 0',
		value: 412.5,
		unit: 'mm',
		step: 10,
		min: 0,
		max: 1000,
		isBusy: false,
		onpress,
		onrelease,
		onseek,
		onseekend,
		formatValue: (value: number) => value.toFixed(2),
		...overrides,
	})

	return { rerender, onpress, onrelease, onseek, onseekend }
}

function numberBox(text: string) {
	const { x, y } = screen.getByText(text).getBoundingClientRect()
	return { x, y }
}

const warning = 'The axis reads past its limit.'

function queryTooltipTexts() {
	return screen.queryAllByRole('tooltip').map((tooltip) => tooltip.textContent.trim())
}

function rowHeight() {
	return screen.getByRole('group', { name: 'Axis 0' }).getBoundingClientRect().height
}

function queryDecrease() {
	return screen.getByRole('button', { name: '−10 mm, Axis 0' })
}

function queryIncrease() {
	return screen.getByRole('button', { name: '+10 mm, Axis 0' })
}

function querySlider() {
	return screen.getByRole('slider', { name: 'Axis 0' })
}

describe('JogRow', () => {
	it('names the group by its label', () => {
		renderRow()

		expect(screen.getByRole('group', { name: 'Axis 0' })).toBeInTheDocument()
	})

	it('shows each stepper as a signed step with its unit', () => {
		renderRow()

		expect(queryDecrease()).toHaveTextContent('−10 mm')
		expect(queryIncrease()).toHaveTextContent('+10 mm')
	})

	it('labels the steppers in stepUnit when the readout shows another unit', () => {
		renderRow({ label: 'Joint 0', unit: 'rad', step: 5, stepUnit: '°' })

		expect(screen.getByRole('button', { name: '+5°, Joint 0' })).toHaveTextContent('+5°')
	})

	it('sets a degree step flush against its number, in the text and the name', () => {
		renderRow({ label: 'Position', unit: '°', step: 5 })

		const increase = screen.getByRole('button', { name: '+5°, Position' })

		expect(increase).toHaveTextContent('+5°')
		expect(screen.getByRole('button', { name: '−5°, Position' })).toHaveTextContent('−5°')
	})

	it.each<JogRowCase>([
		{ name: 'busy', overrides: { isBusy: true } },
		{ name: 'holding a direction', overrides: { busyDirection: 'increase' } },
	])('keeps the live value in its slot while $name', ({ overrides }) => {
		renderRow(overrides)

		expect(within(screen.getByRole('group', { name: 'Axis 0' })).getByText('412.50')).toBeVisible()
	})

	it.each<{ status: JogMoveStatus; badgeClass: string; hasDots: boolean }>([
		{ status: 'sending', badgeClass: 'readout-pending', hasDots: true },
		{ status: 'sent', badgeClass: 'readout-success', hasDots: false },
		{ status: 'failed', badgeClass: 'readout-danger', hasDots: false },
	])(
		'draws a $status move as a badge with its target in place of the value',
		({ status, badgeClass, hasDots }) => {
			renderRow({ move: { target: 422.5, status } })

			const badge = screen.getByTestId('jog-move')

			expect({
				text: badge.textContent.trim(),
				hasStatusClass: badge.classList.contains(badgeClass),
				hasDots: badge.querySelector('.progress-dots') !== null,
				showsValue: screen.queryByText('412.50') !== null,
			}).toEqual({ text: '422.50 mm', hasStatusClass: true, hasDots, showsValue: false })
		}
	)

	it('shows a placeholder while the value is unknown', () => {
		renderRow({ value: undefined })

		expect(screen.getByRole('group', { name: 'Axis 0' })).toHaveTextContent('−10 mm +10 mm -')
	})

	it('marks both steppers aria-disabled while busy', () => {
		renderRow({ isBusy: true })

		expect(queryDecrease()).toHaveAttribute('aria-disabled', 'true')
		expect(queryIncrease()).toHaveAttribute('aria-disabled', 'true')
	})

	it('keeps a busy stepper focusable', async () => {
		renderRow({ isBusy: true })
		const user = userEvent.setup()

		await user.tab()

		expect(queryDecrease()).toHaveFocus()
	})

	it('leaves both steppers enabled when idle inside the bounds', () => {
		renderRow()

		expect(queryDecrease()).not.toHaveAttribute('aria-disabled')
		expect(queryIncrease()).not.toHaveAttribute('aria-disabled')
	})

	it.each([
		{ stepper: 'increase', bound: 'max', value: 1000, held: queryIncrease, free: queryDecrease },
		{ stepper: 'decrease', bound: 'min', value: 0, held: queryDecrease, free: queryIncrease },
	])('disables only the $stepper stepper at $bound', ({ value, held, free }) => {
		renderRow({ value })

		expect(held()).toHaveAttribute('aria-disabled', 'true')
		expect(free()).not.toHaveAttribute('aria-disabled')
	})

	it.each<{
		reason: string
		overrides: Partial<JogRowProps>
		target: () => HTMLElement
	}>([
		{ reason: 'a busy stepper', overrides: { isBusy: true }, target: queryIncrease },
		{
			reason: 'the stepper toward a reached bound',
			overrides: { value: 1000 },
			target: queryIncrease,
		},
		{
			reason: 'the decrease stepper while the increase hold is shown',
			overrides: { busyDirection: 'increase' },
			target: queryDecrease,
		},
		{
			reason: 'the increase stepper while its own hold is shown',
			overrides: { busyDirection: 'increase' },
			target: queryIncrease,
		},
	])('calls nothing on a press and release of $reason', async ({ overrides, target }) => {
		const { onpress, onrelease } = renderRow(overrides)
		const user = userEvent.setup()

		await user.pointer({ target: target(), keys: '[MouseLeft]' })

		expect(onpress).not.toHaveBeenCalled()
		expect(onrelease).not.toHaveBeenCalled()
	})

	it('presses with the stepper direction, then releases once', async () => {
		const { onpress, onrelease } = renderRow()
		const user = userEvent.setup()

		await user.pointer({ target: queryDecrease(), keys: '[MouseLeft>]' })

		expect(onpress, 'the press starts the hold').toHaveBeenCalledExactlyOnceWith('decrease')
		expect(onrelease, 'nothing releases mid-hold').not.toHaveBeenCalled()

		await user.pointer({ keys: '[/MouseLeft]' })

		expect(onpress, 'the release does not press again').toHaveBeenCalledTimes(1)
		expect(onrelease, 'the release ends the hold').toHaveBeenCalledTimes(1)
	})

	it('holds from the keyboard on the increase stepper', async () => {
		const { onpress, onrelease } = renderRow()
		const user = userEvent.setup()
		queryIncrease().focus()

		await user.keyboard('[Space]')

		expect(onpress).toHaveBeenCalledExactlyOnceWith('increase')
		expect(onrelease).toHaveBeenCalledTimes(1)
	})

	it('holds from the keyboard on the increase stepper with Enter', async () => {
		const { onpress, onrelease } = renderRow()
		const user = userEvent.setup()
		queryIncrease().focus()

		await user.keyboard('[Enter]')

		expect(onpress).toHaveBeenCalledExactlyOnceWith('increase')
		expect(onrelease).toHaveBeenCalledTimes(1)
	})

	it('calls onpress once when a second stepper is pressed during a hold', () => {
		const { onpress } = renderRow()

		fireEvent.keyDown(queryIncrease(), { key: 'Enter' })
		fireEvent.keyDown(queryDecrease(), { key: ' ' })

		expect(onpress).toHaveBeenCalledExactlyOnceWith('increase')
	})

	it('does not call onrelease for a release with no accepted press', () => {
		const { onrelease } = renderRow()

		fireEvent.keyUp(queryIncrease(), { key: ' ' })

		expect(onrelease).not.toHaveBeenCalled()
	})

	it('ignores a release on a stepper whose press was rejected during the other hold', () => {
		const { onpress, onrelease } = renderRow()

		fireEvent.keyDown(queryIncrease(), { key: 'Enter' })
		fireEvent.keyDown(queryDecrease(), { key: ' ' })
		fireEvent.keyUp(queryDecrease(), { key: ' ' })

		expect(onpress).toHaveBeenCalledExactlyOnceWith('increase')
		expect(onrelease, 'the rejected stepper does not end the hold').not.toHaveBeenCalled()

		fireEvent.keyUp(queryIncrease(), { key: 'Enter' })

		expect(onrelease, 'the held stepper ends it').toHaveBeenCalledTimes(1)
	})

	it('keeps the number in place while a held stepper sends its move', async () => {
		renderRow({ move: { target: 412.5, status: 'sent' } })
		await document.fonts.ready
		const settled = numberBox('412.50')
		cleanup()
		renderRow({ busyDirection: 'increase', move: { target: 412.5, status: 'sending' } })

		expect(numberBox('412.50'), 'number box while the increase stepper is held').toEqual(settled)
	})

	it('marks the other stepper aria-disabled while a hold is shown', () => {
		renderRow({ busyDirection: 'increase' })

		expect(queryDecrease()).toHaveAttribute('aria-disabled', 'true')
	})

	it('never sets aria-busy on a stepper', () => {
		renderRow({ busyDirection: 'increase' })

		expect(queryIncrease()).not.toHaveAttribute('aria-busy')
		expect(queryDecrease()).not.toHaveAttribute('aria-busy')
	})

	it('describes a busy stepper by the busy reason', () => {
		renderRow({ isBusy: true })

		expect(queryDecrease()).toHaveAccessibleDescription('Wait for the move in flight to finish.')
		expect(queryIncrease()).toHaveAccessibleDescription('Wait for the move in flight to finish.')
	})

	it('describes a busy stepper by the caller blocked reason in place of the busy sentence', () => {
		renderRow({ isBusy: true, blockedReason: 'Waiting for the joint limits to load.' })

		expect(queryDecrease()).toHaveAccessibleDescription('Waiting for the joint limits to load.')
		expect(queryIncrease()).toHaveAccessibleDescription('Waiting for the joint limits to load.')
	})

	it('keeps the steppers live when a blocked reason is given but the row is not busy', () => {
		renderRow({ isBusy: false, blockedReason: 'Exit manual mode to move' })

		expect(queryDecrease()).not.toHaveAttribute('aria-disabled')
		expect(queryIncrease()).not.toHaveAttribute('aria-disabled')
	})

	it.each([
		{
			value: 1000,
			described: queryIncrease,
			plain: queryDecrease,
			description: 'Axis 0 is already at its highest value.',
		},
		{
			value: 0,
			described: queryDecrease,
			plain: queryIncrease,
			description: 'Axis 0 is already at its lowest value.',
		},
	])(
		'describes only the stepper toward the bound at $value, by the blocked reason',
		({ value, described, plain, description }) => {
			renderRow({ value })

			expect(described()).toHaveAccessibleDescription(description)
			expect(plain()).not.toHaveAccessibleDescription()
		}
	)

	it('keeps the bound reason when a blocked reason is given and the row is not busy', () => {
		renderRow({ value: 1000, blockedReason: 'Exit manual mode to move' })

		expect(queryIncrease()).toHaveAccessibleDescription('Axis 0 is already at its highest value.')
	})

	it('describes a held-back stepper by both the row description and the reason', () => {
		renderRow({ value: 0, describedBy: 'manual-hint' })

		expect(queryDecrease()).toHaveAttribute(
			'aria-describedby',
			expect.stringMatching(/^manual-hint \S+$/u)
		)
	})

	it('points both steppers at the description', () => {
		renderRow({ describedBy: 'manual-hint' })

		expect(queryDecrease()).toHaveAttribute('aria-describedby', 'manual-hint')
		expect(queryIncrease()).toHaveAttribute('aria-describedby', 'manual-hint')
	})

	it('references no description by default', () => {
		renderRow()

		expect(queryIncrease()).not.toHaveAttribute('aria-describedby')
	})

	describe('the slider', () => {
		it('sits at the live value', () => {
			renderRow()

			expect(querySlider()).toHaveValue('412.5')
		})

		it('sits at the target while a move shows', () => {
			renderRow({ move: { target: 500, status: 'queuing' } })

			expect(querySlider()).toHaveValue('500')
		})

		it('reads the shown value with its unit', () => {
			renderRow()

			expect(querySlider()).toHaveAttribute('aria-valuetext', '412.50 mm')
		})

		it('seeks to a dragged value', async () => {
			const { onseek } = renderRow()

			await fireEvent.input(querySlider(), { target: { value: '600' } })

			expect(onseek.mock.calls).toEqual([[600]])
		})

		it('snaps back to the shown value after a drag the caller does not show', async () => {
			renderRow()

			await fireEvent.input(querySlider(), { target: { value: '600' } })

			expect(querySlider()).toHaveValue('412.5')
		})

		it('ends the seek when the drag lets go', async () => {
			const { onseekend } = renderRow()

			await fireEvent.input(screen.getByRole('slider'), { target: { value: '600' } })
			await fireEvent.change(querySlider(), { target: { value: '600' } })

			expect(onseekend).toHaveBeenCalledOnce()
		})

		it.each([
			{ key: 'ArrowRight', target: 422.5 },
			{ key: 'ArrowUp', target: 422.5 },
			{ key: 'ArrowLeft', target: 402.5 },
			{ key: 'ArrowDown', target: 402.5 },
			{ key: 'PageUp', target: 512.5 },
			{ key: 'PageDown', target: 312.5 },
			{ key: 'Home', target: 0 },
			{ key: 'End', target: 1000 },
		])('seeks to $target on $key, then ends the seek', async ({ key, target }) => {
			const { onseek, onseekend } = renderRow()

			await fireEvent.keyDown(querySlider(), { key })

			expect([onseek.mock.calls, onseekend.mock.calls.length]).toEqual([[[target]], 1])
		})

		it('stops a key seek at max', async () => {
			const { onseek } = renderRow({ value: 995 })

			await fireEvent.keyDown(querySlider(), { key: 'ArrowRight' })

			expect(onseek.mock.calls).toEqual([[1000]])
		})

		it('ends an accepted drag that is let go after the row turns busy', async () => {
			const { rerender, onseekend } = renderRow()
			await fireEvent.input(screen.getByRole('slider'), { target: { value: '600' } })

			await rerender({ isBusy: true })
			await fireEvent.change(screen.getByRole('slider'))

			expect(onseekend).toHaveBeenCalledOnce()
		})

		it('seeks nothing from a drag or a key while busy', async () => {
			const { onseek, onseekend } = renderRow({ isBusy: true })

			await fireEvent.input(querySlider(), { target: { value: '600' } })
			await fireEvent.change(querySlider(), { target: { value: '600' } })
			await fireEvent.keyDown(querySlider(), { key: 'ArrowRight' })

			expect([onseek.mock.calls, onseekend.mock.calls]).toEqual([[], []])
		})

		it('is aria-disabled and says why while busy', () => {
			renderRow({ isBusy: true })

			expect(querySlider()).toHaveAttribute('aria-disabled', 'true')
			expect(querySlider()).toHaveAccessibleDescription('Wait for the move in flight to finish.')
		})

		it('says the caller blocked reason in place of the busy sentence', () => {
			renderRow({ isBusy: true, blockedReason: 'Exit manual mode to move' })

			expect(querySlider()).toHaveAccessibleDescription('Exit manual mode to move')
		})

		it('stays live at a bound, where only one stepper is held back', () => {
			renderRow({ value: 1000 })

			expect(querySlider()).not.toHaveAttribute('aria-disabled')
		})

		it.each<JogRowCase>([
			{ name: 'without a max', overrides: { max: undefined } },
			{ name: 'without a min', overrides: { min: undefined } },
			{ name: 'when max does not exceed min', overrides: { value: 5, min: 5, max: 5 } },
			{ name: 'without onseek', overrides: { onseek: undefined } },
		])('is not drawn $name', ({ overrides }) => {
			renderRow(overrides)

			expect(screen.queryByRole('slider')).not.toBeInTheDocument()
		})
	})

	describe('a notice', () => {
		const notice = 'Not sent. The axis was already moving.'

		it('opens by itself below the readout, in place of a warning', async () => {
			renderRow({ notice, warning })

			const readout = screen.getByText('412.50').parentElement
			assertExists(readout, 'The value sits in no readout')
			expect(readout).toHaveClass('readout-warning')
			await vi.waitFor(() => {
				expect(queryTooltipTexts()).toEqual([notice])
				const tooltipBox = screen.getByRole('tooltip').getBoundingClientRect()
				const readoutBox = readout.getBoundingClientRect()
				expect(tooltipBox.top).toBeGreaterThanOrEqual(readoutBox.bottom)
				expect(tooltipBox.top - readoutBox.bottom).toBeLessThan(readoutBox.height)
				expect(tooltipBox.left).toBeLessThan(readoutBox.right)
				expect(tooltipBox.right).toBeGreaterThan(readoutBox.left)
			})
		})

		it('is announced when it arrives', async () => {
			const { rerender } = renderRow()
			const announcement = screen.getByTestId('jog-notice')
			expect(announcement).toHaveAttribute('aria-live', 'polite')
			expect(announcement).toHaveTextContent('')

			await rerender({ notice })

			expect(announcement).toHaveTextContent(notice)
		})
	})

	describe('a warning', () => {
		it('shows while the pointer is over the value', async () => {
			renderRow({ warning })
			const user = userEvent.setup()

			await user.hover(screen.getByText('412.50'))

			await waitFor(() => {
				expect(queryTooltipTexts()).toEqual([warning])
			})
		})

		it.each([
			{ stepper: 'decrease', button: queryDecrease },
			{ stepper: 'increase', button: queryIncrease },
		])('shows while the enabled $stepper stepper has focus', async ({ button }) => {
			renderRow({ warning })

			button().focus()

			await waitFor(() => {
				expect(queryTooltipTexts()).toEqual([warning])
			})
		})

		it('leaves a focused held-back stepper showing its own reason alone', async () => {
			renderRow({ warning, value: 1000 })

			queryIncrease().focus()

			await waitFor(() => {
				expect(queryTooltipTexts()).toEqual(['Axis 0 is already at its highest value.'])
			})
		})

		it('describes both steppers', () => {
			renderRow({ warning })

			expect(queryDecrease()).toHaveAccessibleDescription(warning)
			expect(queryIncrease()).toHaveAccessibleDescription(warning)
		})

		it('describes a held-back stepper after its reason', () => {
			renderRow({ warning, value: 1000 })

			expect(queryIncrease()).toHaveAccessibleDescription(
				`Axis 0 is already at its highest value. ${warning}`
			)
		})

		it('marks the idle value', () => {
			renderRow({ warning })

			expect(screen.getByText('412.50').parentElement).toHaveClass('readout-warning')
		})

		it('gives way to a move, with no border and no tooltip', async () => {
			renderRow({ warning, move: { target: 422.5, status: 'queuing' } })
			const user = userEvent.setup()

			queryIncrease().focus()
			await user.hover(screen.getByText('422.50'))

			expect(screen.getByTestId('jog-move')).not.toHaveClass('readout-warning')
			expect(queryTooltipTexts()).toEqual([])
		})

		it.each<JogRowCase>([
			{ name: 'idle', overrides: {} },
			{ name: 'queuing', overrides: { move: { target: 422.5, status: 'queuing' } } },
			{ name: 'sending', overrides: { move: { target: 422.5, status: 'sending' } } },
			{ name: 'sent', overrides: { move: { target: 422.5, status: 'sent' } } },
			{ name: 'failed', overrides: { move: { target: 422.5, status: 'failed' } } },
		])('keeps the row and the readout height while $name', async ({ overrides }) => {
			const heights = () => ({
				row: rowHeight(),
				readout: screen.getByText('mm').parentElement?.getBoundingClientRect().height,
			})
			renderRow()
			await document.fonts.ready
			const plain = heights()
			cleanup()

			renderRow(overrides)
			const unwarned = heights()
			cleanup()
			renderRow({ ...overrides, warning })

			expect([unwarned, heights()]).toEqual([plain, plain])
		})

		it('draws no tooltip trigger and no hidden copy without one', () => {
			renderRow()

			expect(screen.getByText('412.50').closest('[data-tooltip-trigger]')).toBeNull()
			expect(
				screen.getByRole('group', { name: 'Axis 0' }).querySelector('.sr-only:not([aria-live])')
			).toBeNull()
		})
	})

	it('shows the full label as the title of the label text', () => {
		renderRow({ label: 'A very long joint name' })

		expect(screen.getByText('A very long joint name')).toHaveAttribute(
			'title',
			'A very long joint name'
		)
	})
})
