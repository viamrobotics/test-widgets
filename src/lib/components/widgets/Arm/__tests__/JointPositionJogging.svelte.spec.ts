import type { ComponentProps } from 'svelte'

import { fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { settle } from '#lib/components/__tests__/fixtures/fake-timers.js'
import { createHoldCancelSignal } from '#lib/components/hold-cancel-signal.js'
import { JogDroppedError } from '#lib/components/jog-dropped-error.js'
import { DEFAULT_JOG_QUEUE_TIMING } from '#lib/components/useJogQueue.svelte.js'
import { tick } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../JointPositionJogging.svelte'

const timing = DEFAULT_JOG_QUEUE_TIMING

let user: ReturnType<typeof userEvent.setup>

function renderSubject(props: Partial<ComponentProps<typeof Subject>> = {}) {
	render(Subject, {
		positions: [0],
		jointLimitsDegrees: [],
		moveToJointPositions: vi.fn().mockResolvedValue(undefined),
		useRadians: false,
		isMoving: false,
		hasReadFailed: false,
		holdCancel: createHoldCancelSignal(),
		...props,
	})
}

function jogStepSelect() {
	return screen.getByRole('combobox', { name: /jog step/iu })
}

async function chooseJogStep(label: string) {
	await user.click(jogStepSelect())
	await user.click(await screen.findByRole('option', { name: label }))
}

function increaseButton(jointIndex: number, degrees: number) {
	return screen.getByRole('button', { name: `+${degrees}°, Joint ${jointIndex}` })
}

function decreaseButton(jointIndex: number, degrees: number) {
	return screen.getByRole('button', { name: `−${degrees}°, Joint ${jointIndex}` })
}

function row(jointIndex: number) {
	return screen.getByRole('group', { name: `Joint ${jointIndex}` })
}

function pendingMoves() {
	const resolvers: (() => void)[] = []
	const moveToJointPositions = vi.fn(
		() =>
			new Promise<void>((resolve) => {
				resolvers.push(resolve)
			})
	)

	async function resolveMoves() {
		for (const resolve of resolvers) resolve()
		await settle()
	}

	return { moveToJointPositions, resolveMoves }
}

async function startMove(jointIndex: number) {
	await user.click(increaseButton(jointIndex, 5))
	vi.advanceTimersByTime(timing.sendDebounceMs)
	await tick()
}

function rowStatus(jointIndex: number) {
	const found = screen.getAllByRole('status')[jointIndex]
	if (!found) throw new Error(`No status for joint ${jointIndex}`)
	return found
}

async function jogSecondJoint() {
	const pending = pendingMoves()
	renderSubject({ positions: [0, 0], moveToJointPositions: pending.moveToJointPositions })

	await startMove(0)
	await user.click(increaseButton(1, 5))
	return pending
}

describe('Arm joint-position-jogging', () => {
	beforeEach(() => {
		vi.useFakeTimers()
		user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('defaults the jog step to 5 degrees', () => {
		renderSubject()

		expect(jogStepSelect()).toHaveTextContent('5°')
		expect(increaseButton(0, 5)).toMatchTextContent('+5°')
	})

	it('labels each joint and shows its current position', () => {
		renderSubject({ positions: [12, -4.5] })

		expect(row(0)).toMatchTextContent('12.00 °')
		expect(row(1)).toMatchTextContent('-4.50 °')
	})

	it('offers 1, 5, 10, and 15 degree jog steps', async () => {
		renderSubject()

		await user.click(jogStepSelect())

		const options = await screen.findAllByRole('option')
		const labels = options.map((option) => option.textContent?.trim())
		expect(labels).toEqual(['1°', '5°', '10°', '15°'])
	})

	it.each([
		{ direction: 'increase', target: 20, press: () => increaseButton(0, 10) },
		{ direction: 'decrease', target: 0, press: () => decreaseButton(0, 10) },
	])('jogs by the selected amount on $direction', async ({ press, target }) => {
		const moveToJointPositions = vi.fn().mockResolvedValue(undefined)
		renderSubject({ positions: [10], moveToJointPositions })

		await chooseJogStep('10°')
		await user.click(press())
		vi.advanceTimersByTime(timing.sendDebounceMs)

		expect(moveToJointPositions).toHaveBeenCalledWith([target])
	})

	it('adds rapid presses into a single move', async () => {
		const moveToJointPositions = vi.fn().mockResolvedValue(undefined)
		renderSubject({ moveToJointPositions })

		const button = increaseButton(0, 5)
		await user.click(button)
		await user.click(button)
		await user.click(button)
		expect(moveToJointPositions).not.toHaveBeenCalled()

		vi.advanceTimersByTime(timing.sendDebounceMs)

		expect(moveToJointPositions).toHaveBeenCalledTimes(1)
		expect(moveToJointPositions).toHaveBeenCalledWith([15])
	})

	it('shows the expected position in the row while a button is held', async () => {
		renderSubject({ positions: [30] })

		await user.pointer({ target: increaseButton(0, 5), keys: '[MouseLeft>]' })

		expect(rowStatus(0)).toMatchTextContent('Joint 0 will move to 35.00°')
	})

	it('keeps adding while a button is held', async () => {
		const moveToJointPositions = vi.fn().mockResolvedValue(undefined)
		renderSubject({ positions: [30], moveToJointPositions })

		await user.pointer({ target: increaseButton(0, 5), keys: '[MouseLeft>]' })
		vi.advanceTimersByTime(timing.holdRepeatDelayMs + timing.holdRepeatIntervalMs * 2)
		await tick()

		expect(rowStatus(0)).toMatchTextContent('Joint 0 will move to 45.00°')
	})

	it('sends the held total once after release', async () => {
		const moveToJointPositions = vi.fn().mockResolvedValue(undefined)
		renderSubject({ positions: [30], moveToJointPositions })

		await user.pointer({ target: increaseButton(0, 5), keys: '[MouseLeft>]' })
		vi.advanceTimersByTime(timing.holdRepeatDelayMs + timing.holdRepeatIntervalMs * 2)
		await user.pointer({ keys: '[/MouseLeft]' })
		vi.advanceTimersByTime(timing.sendDebounceMs)

		expect(moveToJointPositions.mock.calls, 'moves sent').toEqual([[[45]]])
	})

	it('sends one move to the slider target once the drag lets go', async () => {
		const moveToJointPositions = vi.fn().mockResolvedValue(undefined)
		renderSubject({
			positions: [30],
			jointLimitsDegrees: [{ minDegrees: -180, maxDegrees: 180 }],
			moveToJointPositions,
		})

		const slider = screen.getByRole('slider', { name: 'Joint 0' })

		await fireEvent.input(slider, { target: { value: '90' } })
		await fireEvent.change(slider)
		vi.advanceTimersByTime(timing.sendDebounceMs)

		expect(moveToJointPositions.mock.calls, 'moves sent').toEqual([[[90]]])
	})

	it('ends the hold and sends when the pointer is cancelled on a held button', async () => {
		const moveToJointPositions = vi.fn().mockResolvedValue(undefined)
		renderSubject({ positions: [30], moveToJointPositions })

		await user.pointer({ target: increaseButton(0, 5), keys: '[MouseLeft>]' })
		await fireEvent.pointerCancel(increaseButton(0, 5))
		vi.advanceTimersByTime(timing.sendDebounceMs)

		expect(moveToJointPositions).toHaveBeenCalledWith([35])
	})

	it('does not start a hold on a non-primary mouse button', async () => {
		const moveToJointPositions = vi.fn().mockResolvedValue(undefined)
		renderSubject({ moveToJointPositions })

		await user.pointer({ target: increaseButton(0, 5), keys: '[MouseRight>]' })
		vi.advanceTimersByTime(timing.sendDebounceMs + timing.holdRepeatDelayMs)

		expect(moveToJointPositions).not.toHaveBeenCalled()
	})

	it('shows the expected position in radians when the toggle is on', async () => {
		renderSubject({ positions: [90], useRadians: true })

		await user.click(increaseButton(0, 5))

		expect(rowStatus(0)).toMatchTextContent('Joint 0 will move to 1.66 rad')
	})

	it('clamps the jog to the joint limit and shows the clamped target', async () => {
		const moveToJointPositions = vi.fn().mockResolvedValue(undefined)
		renderSubject({
			positions: [350],
			jointLimitsDegrees: [{ minDegrees: -360, maxDegrees: 360 }],
			moveToJointPositions,
		})

		await chooseJogStep('15°')
		await user.click(increaseButton(0, 15))

		expect(rowStatus(0)).toMatchTextContent('Joint 0 will move to 360.00°')

		vi.advanceTimersByTime(timing.sendDebounceMs)
		expect(moveToJointPositions).toHaveBeenCalledWith([360])
	})

	it('clamps a decrease to the lower joint limit', async () => {
		const moveToJointPositions = vi.fn().mockResolvedValue(undefined)
		renderSubject({
			positions: [-350],
			jointLimitsDegrees: [{ minDegrees: -360, maxDegrees: 360 }],
			moveToJointPositions,
		})

		await chooseJogStep('15°')
		await user.click(decreaseButton(0, 15))
		vi.advanceTimersByTime(timing.sendDebounceMs)

		expect(moveToJointPositions).toHaveBeenCalledWith([-360])
	})

	it('does not clamp a joint with no limit entry', async () => {
		renderSubject({
			positions: [350, 350],
			jointLimitsDegrees: [{ minDegrees: -360, maxDegrees: 360 }],
		})

		await chooseJogStep('15°')
		await user.click(increaseButton(1, 15))

		expect(rowStatus(1)).toMatchTextContent('Joint 1 will move to 365.00°')
	})

	it('sends nothing for a step from a joint already at its limit', async () => {
		const moveToJointPositions = vi.fn().mockResolvedValue(undefined)
		renderSubject({
			positions: [360],
			jointLimitsDegrees: [{ minDegrees: -360, maxDegrees: 360 }],
			moveToJointPositions,
		})

		await user.click(increaseButton(0, 5))
		vi.advanceTimersByTime(timing.sendDebounceMs)

		expect(moveToJointPositions).not.toHaveBeenCalled()
	})

	it('queues from a keyboard activation', async () => {
		const moveToJointPositions = vi.fn().mockResolvedValue(undefined)
		renderSubject({ moveToJointPositions })

		increaseButton(0, 5).focus()
		await user.keyboard('{Enter}')
		vi.advanceTimersByTime(timing.sendDebounceMs)

		expect(moveToJointPositions).toHaveBeenCalledTimes(1)
		expect(moveToJointPositions).toHaveBeenCalledWith([5])
	})

	it('reports the move while it is in flight', async () => {
		const { moveToJointPositions } = pendingMoves()
		renderSubject({ moveToJointPositions })

		await startMove(0)

		expect(rowStatus(0)).toMatchTextContent('Moving joint 0 to 5.00°')
	})

	it('reports the move once it lands', async () => {
		const { moveToJointPositions, resolveMoves } = pendingMoves()
		renderSubject({ moveToJointPositions })

		await startMove(0)
		await resolveMoves()

		expect(rowStatus(0)).toMatchTextContent('Joint 0 moved to 5.00°')
	})

	it('clears the landed badge after the result display time', async () => {
		const { moveToJointPositions, resolveMoves } = pendingMoves()
		renderSubject({ moveToJointPositions })

		await startMove(0)
		await resolveMoves()
		vi.advanceTimersByTime(timing.resultDisplayMs)
		await tick()

		expect(rowStatus(0)).toBeEmptyDOMElement()
	})

	it('reports a failed move', async () => {
		const moveToJointPositions = vi.fn().mockRejectedValue(new Error('arm offline'))
		renderSubject({ moveToJointPositions })

		await user.click(increaseButton(0, 5))
		await vi.advanceTimersByTimeAsync(timing.sendDebounceMs)
		await tick()

		expect(rowStatus(0)).toMatchTextContent('Move of joint 0 to 5.00° failed')
	})

	it('reports a jog that was not sent, and shows the live angle again', async () => {
		renderSubject({ moveToJointPositions: vi.fn().mockRejectedValue(new JogDroppedError('arm')) })

		await user.click(increaseButton(0, 5))
		await vi.advanceTimersByTimeAsync(timing.sendDebounceMs)
		await tick()

		const row = within(screen.getByRole('group', { name: 'Joint 0' }))
		expect(row.getByTestId('jog-notice')).toHaveTextContent('Not sent. The arm was already moving.')
		expect(rowStatus(0), 'the row announces it once').toMatchTextContent('')
		expect(screen.queryByTestId('jog-move')).not.toBeInTheDocument()
	})

	it('does not queue while the arm is moving', async () => {
		const moveToJointPositions = vi.fn().mockResolvedValue(undefined)
		renderSubject({ moveToJointPositions, isMoving: true })

		await user.click(increaseButton(0, 5))
		vi.advanceTimersByTime(timing.sendDebounceMs)

		expect(moveToJointPositions, 'moves sent').not.toHaveBeenCalled()
		expect(rowStatus(0)).toBeEmptyDOMElement()
	})

	it('keeps an empty status in every idle row, so the first step is announced', () => {
		renderSubject({ positions: [0, 0, 0] })

		const statuses = screen.getAllByRole('status')
		expect(statuses).toHaveLength(3)
		expect(statuses.filter((status) => status.textContent?.trim() !== '')).toEqual([])
	})

	it('announces a sending step and a queued step by their text', async () => {
		const { moveToJointPositions } = pendingMoves()
		renderSubject({ positions: [0, 0], moveToJointPositions })

		await startMove(0)
		await user.click(increaseButton(1, 5))

		expect(rowStatus(0), 'status of the sending row').toMatchTextContent('Moving joint 0 to 5.00°')
		expect(rowStatus(1), 'status of the queued row').toMatchTextContent(
			'Joint 1 will move to 5.00°'
		)
	})

	it('draws progress dots on a sending step and not on a queued step', async () => {
		const { moveToJointPositions } = pendingMoves()
		renderSubject({ positions: [0, 0], moveToJointPositions })

		await startMove(0)
		await user.click(increaseButton(1, 5))

		expect(
			[
				within(row(0)).getByTestId('jog-move').querySelector('.progress-dots') !== null,
				within(row(1)).getByTestId('jog-move').querySelector('.progress-dots') !== null,
			],
			'dots on the sending row and the queued row'
		).toEqual([true, false])
	})

	it('names each jog button starting with its visible text', () => {
		renderSubject({ positions: [0, 0] })

		const decrease = screen.getByRole('button', { name: '−5°, Joint 1' })
		const increase = screen.getByRole('button', { name: '+5°, Joint 1' })

		expect(decrease).toMatchTextContent('−5°')
		expect(increase).toMatchTextContent('+5°')
	})

	it('says why a jog button is held back while the arm is moving', () => {
		renderSubject({ isMoving: true })

		expect(increaseButton(0, 5)).toHaveAccessibleDescription('Wait for the arm to stop moving.')
	})

	it('says why a joint is held back while its own move is sent', async () => {
		const moveToJointPositions = vi.fn(() => new Promise<void>(() => {}))
		renderSubject({ positions: [0, 0], moveToJointPositions })

		await user.click(increaseButton(0, 5))
		vi.advanceTimersByTime(timing.sendDebounceMs)
		await tick()

		expect(increaseButton(0, 5)).toHaveAccessibleDescription(
			'Wait for the move of joint 0 to finish.'
		)

		expect(increaseButton(1, 5)).not.toHaveAccessibleDescription()
	})

	describe('with a second joint jogged while the first move is sent', () => {
		it('keeps the badge of the first joint', async () => {
			await jogSecondJoint()

			expect(rowStatus(0)).toMatchTextContent('Moving joint 0 to 5.00°')
		})

		it('sends the second move with the first joint target', async () => {
			const { moveToJointPositions } = await jogSecondJoint()
			vi.advanceTimersByTime(timing.sendDebounceMs)

			expect(moveToJointPositions.mock.calls, 'moves sent').toEqual([[[5, 0]], [[5, 5]]])
		})

		it('marks both joints as moved once the moves land', async () => {
			const { resolveMoves } = await jogSecondJoint()
			vi.advanceTimersByTime(timing.sendDebounceMs)
			await resolveMoves()

			expect(rowStatus(0), 'status of joint 0').toMatchTextContent('Joint 0 moved to 5.00°')
			expect(rowStatus(1), 'status of joint 1').toMatchTextContent('Joint 1 moved to 5.00°')
		})
	})
})
