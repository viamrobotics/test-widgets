import '../../../app.css'

import type { ComponentProps } from 'svelte'

import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { JogMoveStatus } from '../jog-move'

import JogRow from '../JogRow.svelte'

type JogRowProps = ComponentProps<typeof JogRow>

const renderRow = (overrides: Partial<JogRowProps> = {}) => {
	const onPress = vi.fn<JogRowProps['onPress']>()
	const onRelease = vi.fn<JogRowProps['onRelease']>()
	const onSeek = vi.fn<(target: number) => void>()
	const onSeekEnd = vi.fn<() => void>()
	render(JogRow, {
		label: 'Axis 0',
		value: 412.5,
		formatValue: (value: number) => value.toFixed(2),
		unit: 'mm',
		step: 10,
		min: 0,
		max: 1000,
		isBusy: false,
		onPress,
		onRelease,
		onSeek,
		onSeekEnd,
		...overrides,
	})
	return { onPress, onRelease, onSeek, onSeekEnd }
}

const numberBox = (text: string) => {
	const { x, y } = screen.getByText(text).getBoundingClientRect()
	return { x, y }
}

const getDecrease = () => screen.getByRole('button', { name: '−10 mm, Axis 0' })
const getIncrease = () => screen.getByRole('button', { name: '+10 mm, Axis 0' })
const getSlider = () => screen.getByRole('slider', { name: 'Axis 0' })

describe('JogRow', () => {
	it('names the group by its label', () => {
		renderRow()

		expect(screen.getByRole('group', { name: 'Axis 0' })).toBeInTheDocument()
	})

	it('shows each stepper as a signed step with its unit', () => {
		renderRow()

		expect(getDecrease()).toHaveTextContent('−10 mm')
		expect(getIncrease()).toHaveTextContent('+10 mm')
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

	it.each<{ name: string; overrides: Partial<JogRowProps> }>([
		{ name: 'busy', overrides: { isBusy: true } },
		{ name: 'holding a direction', overrides: { busyDirection: 'increase' } },
	])('keeps the live value in its slot while $name', ({ overrides }) => {
		renderRow(overrides)

		expect(within(screen.getByRole('group', { name: 'Axis 0' })).getByText('412.50')).toBeVisible()
	})

	it.each<{ status: JogMoveStatus; badgeClass: string; hasDots: boolean }>([
		{ status: 'sending', badgeClass: 'bg-pending-light', hasDots: true },
		{ status: 'sent', badgeClass: 'bg-success-light', hasDots: false },
		{ status: 'failed', badgeClass: 'bg-danger-light', hasDots: false },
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
			}).toEqual({ text: '422.50mm', hasStatusClass: true, hasDots, showsValue: false })
		}
	)

	it('shows a placeholder while the value is unknown', () => {
		renderRow({ value: undefined })

		expect(screen.getByRole('group', { name: 'Axis 0' })).toHaveTextContent('−10 mm +10 mm -')
	})

	it('marks both steppers aria-disabled while busy', () => {
		renderRow({ isBusy: true })

		expect(getDecrease()).toHaveAttribute('aria-disabled', 'true')
		expect(getIncrease()).toHaveAttribute('aria-disabled', 'true')
	})

	it('keeps a busy stepper focusable', async () => {
		renderRow({ isBusy: true })
		const user = userEvent.setup()

		await user.tab()

		expect(getDecrease()).toHaveFocus()
	})

	it('leaves both steppers enabled when idle inside the bounds', () => {
		renderRow()

		expect(getDecrease()).not.toHaveAttribute('aria-disabled')
		expect(getIncrease()).not.toHaveAttribute('aria-disabled')
	})

	it.each([
		{ stepper: 'increase', bound: 'max', value: 1000, held: getIncrease, free: getDecrease },
		{ stepper: 'decrease', bound: 'min', value: 0, held: getDecrease, free: getIncrease },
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
		{ reason: 'a busy stepper', overrides: { isBusy: true }, target: getIncrease },
		{
			reason: 'the stepper toward a reached bound',
			overrides: { value: 1000 },
			target: getIncrease,
		},
		{
			reason: 'the decrease stepper while the increase hold is shown',
			overrides: { busyDirection: 'increase' },
			target: getDecrease,
		},
		{
			reason: 'the increase stepper while its own hold is shown',
			overrides: { busyDirection: 'increase' },
			target: getIncrease,
		},
	])('calls nothing on a press and release of $reason', async ({ overrides, target }) => {
		const { onPress, onRelease } = renderRow(overrides)
		const user = userEvent.setup()

		await user.pointer({ target: target(), keys: '[MouseLeft]' })

		expect(onPress).not.toHaveBeenCalled()
		expect(onRelease).not.toHaveBeenCalled()
	})

	it('presses with the stepper direction, then releases once', async () => {
		const { onPress, onRelease } = renderRow()
		const user = userEvent.setup()

		await user.pointer({ target: getDecrease(), keys: '[MouseLeft>]' })

		expect(onPress, 'the press starts the hold').toHaveBeenCalledExactlyOnceWith('decrease')
		expect(onRelease, 'nothing releases mid-hold').not.toHaveBeenCalled()

		await user.pointer({ keys: '[/MouseLeft]' })

		expect(onPress, 'the release does not press again').toHaveBeenCalledTimes(1)
		expect(onRelease, 'the release ends the hold').toHaveBeenCalledTimes(1)
	})

	it('holds from the keyboard on the increase stepper', async () => {
		const { onPress, onRelease } = renderRow()
		const user = userEvent.setup()
		getIncrease().focus()

		await user.keyboard('[Space]')

		expect(onPress).toHaveBeenCalledExactlyOnceWith('increase')
		expect(onRelease).toHaveBeenCalledTimes(1)
	})

	it('holds from the keyboard on the increase stepper with Enter', async () => {
		const { onPress, onRelease } = renderRow()
		const user = userEvent.setup()
		getIncrease().focus()

		await user.keyboard('[Enter]')

		expect(onPress).toHaveBeenCalledExactlyOnceWith('increase')
		expect(onRelease).toHaveBeenCalledTimes(1)
	})

	it('calls onPress once when a second stepper is pressed during a hold', () => {
		const { onPress } = renderRow()

		fireEvent.keyDown(getIncrease(), { key: 'Enter' })
		fireEvent.keyDown(getDecrease(), { key: ' ' })

		expect(onPress).toHaveBeenCalledExactlyOnceWith('increase')
	})

	it('does not call onRelease for a release with no accepted press', () => {
		const { onRelease } = renderRow()

		fireEvent.keyUp(getIncrease(), { key: ' ' })

		expect(onRelease).not.toHaveBeenCalled()
	})

	it('ignores a release on a stepper whose press was rejected during the other hold', () => {
		const { onPress, onRelease } = renderRow()

		fireEvent.keyDown(getIncrease(), { key: 'Enter' })
		fireEvent.keyDown(getDecrease(), { key: ' ' })
		fireEvent.keyUp(getDecrease(), { key: ' ' })

		expect(onPress).toHaveBeenCalledExactlyOnceWith('increase')
		expect(onRelease, 'the rejected stepper does not end the hold').not.toHaveBeenCalled()

		fireEvent.keyUp(getIncrease(), { key: 'Enter' })

		expect(onRelease, 'the held stepper ends it').toHaveBeenCalledTimes(1)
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

		expect(getDecrease()).toHaveAttribute('aria-disabled', 'true')
	})

	it('never sets aria-busy on a stepper', () => {
		renderRow({ busyDirection: 'increase' })

		expect(getIncrease()).not.toHaveAttribute('aria-busy')
		expect(getDecrease()).not.toHaveAttribute('aria-busy')
	})

	it('describes a busy stepper by the busy reason', () => {
		renderRow({ isBusy: true })

		expect(getDecrease()).toHaveAccessibleDescription('Wait for the move in flight to finish.')
		expect(getIncrease()).toHaveAccessibleDescription('Wait for the move in flight to finish.')
	})

	it('describes a busy stepper by the caller blocked reason in place of the busy sentence', () => {
		renderRow({ isBusy: true, blockedReason: 'Waiting for the joint limits to load.' })

		expect(getDecrease()).toHaveAccessibleDescription('Waiting for the joint limits to load.')
		expect(getIncrease()).toHaveAccessibleDescription('Waiting for the joint limits to load.')
	})

	it('keeps the steppers live when a blocked reason is given but the row is not busy', () => {
		renderRow({ isBusy: false, blockedReason: 'Exit manual mode to move' })

		expect(getDecrease()).not.toHaveAttribute('aria-disabled')
		expect(getIncrease()).not.toHaveAttribute('aria-disabled')
	})

	it.each([
		{
			value: 1000,
			described: getIncrease,
			plain: getDecrease,
			description: 'Axis 0 is already at its highest value.',
		},
		{
			value: 0,
			described: getDecrease,
			plain: getIncrease,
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

		expect(getIncrease()).toHaveAccessibleDescription('Axis 0 is already at its highest value.')
	})

	it('describes a held-back stepper by both the row description and the reason', () => {
		renderRow({ value: 0, describedBy: 'manual-hint' })

		expect(getDecrease()).toHaveAttribute(
			'aria-describedby',
			expect.stringMatching(/^manual-hint \S+$/u)
		)
	})

	it('points both steppers at the description', () => {
		renderRow({ describedBy: 'manual-hint' })

		expect(getDecrease()).toHaveAttribute('aria-describedby', 'manual-hint')
		expect(getIncrease()).toHaveAttribute('aria-describedby', 'manual-hint')
	})

	it('references no description by default', () => {
		renderRow()

		expect(getIncrease()).not.toHaveAttribute('aria-describedby')
	})

	describe('the slider', () => {
		it('sits at the live value', () => {
			renderRow()

			expect(getSlider()).toHaveValue('412.5')
		})

		it('sits at the target while a move shows', () => {
			renderRow({ move: { target: 500, status: 'queuing' } })

			expect(getSlider()).toHaveValue('500')
		})

		it('reads the shown value with its unit', () => {
			renderRow()

			expect(getSlider()).toHaveAttribute('aria-valuetext', '412.50 mm')
		})

		it('seeks to a dragged value', async () => {
			const { onSeek } = renderRow()

			await fireEvent.input(getSlider(), { target: { value: '600' } })

			expect(onSeek.mock.calls).toEqual([[600]])
		})

		it('snaps back to the shown value after a drag the caller does not show', async () => {
			renderRow()

			await fireEvent.input(getSlider(), { target: { value: '600' } })

			expect(getSlider()).toHaveValue('412.5')
		})

		it('ends the seek when the drag lets go', async () => {
			const { onSeekEnd } = renderRow()

			await fireEvent.change(getSlider(), { target: { value: '600' } })

			expect(onSeekEnd).toHaveBeenCalledOnce()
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
			const { onSeek, onSeekEnd } = renderRow()

			await fireEvent.keyDown(getSlider(), { key })

			expect([onSeek.mock.calls, onSeekEnd.mock.calls.length]).toEqual([[[target]], 1])
		})

		it('stops a key seek at max', async () => {
			const { onSeek } = renderRow({ value: 995 })

			await fireEvent.keyDown(getSlider(), { key: 'ArrowRight' })

			expect(onSeek.mock.calls).toEqual([[1000]])
		})

		it('seeks nothing from a drag or a key while busy', async () => {
			const { onSeek, onSeekEnd } = renderRow({ isBusy: true })

			await fireEvent.input(getSlider(), { target: { value: '600' } })
			await fireEvent.change(getSlider(), { target: { value: '600' } })
			await fireEvent.keyDown(getSlider(), { key: 'ArrowRight' })

			expect([onSeek.mock.calls, onSeekEnd.mock.calls]).toEqual([[], []])
		})

		it('is aria-disabled and says why while busy', () => {
			renderRow({ isBusy: true })

			expect(getSlider()).toHaveAttribute('aria-disabled', 'true')
			expect(getSlider()).toHaveAccessibleDescription('Wait for the move in flight to finish.')
		})

		it('says the caller blocked reason in place of the busy sentence', () => {
			renderRow({ isBusy: true, blockedReason: 'Exit manual mode to move' })

			expect(getSlider()).toHaveAccessibleDescription('Exit manual mode to move')
		})

		it('stays live at a bound, where only one stepper is held back', () => {
			renderRow({ value: 1000 })

			expect(getSlider()).not.toHaveAttribute('aria-disabled')
		})

		it.each<{ name: string; overrides: Partial<JogRowProps> }>([
			{ name: 'without a max', overrides: { max: undefined } },
			{ name: 'without a min', overrides: { min: undefined } },
			{ name: 'when max does not exceed min', overrides: { value: 5, min: 5, max: 5 } },
			{ name: 'without onSeek', overrides: { onSeek: undefined } },
		])('is not drawn $name', ({ overrides }) => {
			renderRow(overrides)

			expect(screen.queryByRole('slider')).not.toBeInTheDocument()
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
