import type { ComponentProps } from 'svelte'

import { fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { createHoldCancelSignal } from '#lib/components/hold-cancel-signal.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { JointLimit } from '../joint-position-limits'

import Subject from '../MoveToJointPositions.svelte'

let user: ReturnType<typeof userEvent.setup>

function jointLimitsForCount(
	count: number,
	limit: JointLimit = { minDegrees: -180, maxDegrees: 180 }
): JointLimit[] {
	return Array.from({ length: count }, () => ({ ...limit }))
}

function renderSubject(props: Partial<ComponentProps<typeof Subject>>) {
	const positions = props.positions ?? []
	return render(Subject, {
		positions: [],
		moveToJointPositions: vi.fn(),
		holdCancel: createHoldCancelSignal(),
		jointLimitsDegrees: jointLimitsForCount(positions.length),
		hasReadFailed: false,
		...props,
	})
}

async function switchToJointPositions() {
	await user.click(screen.getByRole('radio', { name: /joint positions/iu }))
}

async function renderJointPositionsEditor(props: Partial<ComponentProps<typeof Subject>>) {
	const result = renderSubject(props)
	await switchToJointPositions()
	return result
}

function jointReadout(jointIndex: number) {
	const readout = screen.getByRole('spinbutton', { name: `Joint ${jointIndex}` })
	if (!(readout instanceof HTMLInputElement)) throw new Error(`Joint ${jointIndex} is not an input`)

	return readout
}

function typeJointValue(jointIndex: number, value: string) {
	fireEvent.input(jointReadout(jointIndex), { target: { value } })
}

async function renderWithNarrowLimit(moveToJointPositions = vi.fn()) {
	await renderJointPositionsEditor({
		positions: [0],
		moveToJointPositions,
		jointLimitsDegrees: [{ minDegrees: -90, maxDegrees: 90 }],
	})

	typeJointValue(0, '120')
	return moveToJointPositions
}

async function renderDrifted(liveDegrees: number) {
	const { rerender } = await renderJointPositionsEditor({
		positions: [10],
		jointLimitsDegrees: jointLimitsForCount(1),
	})

	typeJointValue(0, '45')
	await rerender({ positions: [liveDegrees] })
}

async function renderMovingWithEdit() {
	const { rerender } = await renderJointPositionsEditor({
		positions: [10, 20],
		jointLimitsDegrees: jointLimitsForCount(2),
	})

	typeJointValue(0, '45')
	await rerender({ isMoving: true })
}

async function pasteFrom(clipboard: string) {
	vi.mocked(navigator.clipboard.readText).mockResolvedValue(clipboard)
	await user.click(screen.getByRole('button', { name: /paste from clipboard/iu }))
}

function readouts(count: number) {
	return Array.from({ length: count }, (_, index) => jointReadout(index).valueAsNumber)
}

describe('Arm move-to-joint-positions', () => {
	beforeEach(() => {
		user = userEvent.setup()
	})

	it('labels each slider and readout with its joint index', async () => {
		await renderJointPositionsEditor({
			positions: [0, 0],
			jointLimitsDegrees: jointLimitsForCount(2),
		})

		expect(screen.getByRole('slider', { name: 'Joint 0' })).toBeInTheDocument()
		expect(screen.getByRole('slider', { name: 'Joint 1' })).toBeInTheDocument()
		expect(jointReadout(0)).toBeInTheDocument()
		expect(jointReadout(1)).toBeInTheDocument()
	})

	it('suffixes each readout with the angle unit', async () => {
		await renderJointPositionsEditor({
			positions: [0],
			jointLimitsDegrees: jointLimitsForCount(1),
		})

		expect(jointReadout(0)).toHaveAccessibleDescription('°')
	})

	it('does not execute when a readout value is typed', async () => {
		const moveToJointPositions = vi.fn()
		await renderJointPositionsEditor({
			positions: [0],
			moveToJointPositions,
			jointLimitsDegrees: jointLimitsForCount(1),
		})

		typeJointValue(0, '50')

		expect(moveToJointPositions).not.toHaveBeenCalled()
	})

	it('does not execute while the range is dragged', async () => {
		const moveToJointPositions = vi.fn()
		await renderJointPositionsEditor({
			positions: [0],
			moveToJointPositions,
			jointLimitsDegrees: jointLimitsForCount(1),
		})

		const range = screen.getByRole('slider', { name: 'Joint 0' })

		for (const value of ['10', '20', '30', '40', '50']) {
			fireEvent.input(range, { target: { value } })
		}

		expect(moveToJointPositions).not.toHaveBeenCalled()
		expect(jointReadout(0)).toHaveValue(50)
	})

	it('sends the typed positions when Move arm is pressed', async () => {
		const moveToJointPositions = vi.fn()
		await renderJointPositionsEditor({
			positions: [0],
			moveToJointPositions,
			jointLimitsDegrees: jointLimitsForCount(1),
		})

		typeJointValue(0, '45')
		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		expect(moveToJointPositions).toHaveBeenCalledWith([45])
	})

	it('keeps the typed positions when the move is rejected', async () => {
		const moveToJointPositions = vi.fn().mockRejectedValue(new Error('arm offline'))
		await renderJointPositionsEditor({
			positions: [0],
			moveToJointPositions,
			jointLimitsDegrees: jointLimitsForCount(1),
		})

		typeJointValue(0, '45')
		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		expect(jointReadout(0)).toHaveValue(45)
	})

	it('writes "Move failed" to the status line when the move is rejected', async () => {
		const moveToJointPositions = vi
			.fn()
			.mockRejectedValueOnce(new Error('arm offline'))
			.mockReturnValue(new Promise(() => {}))
		await renderJointPositionsEditor({
			positions: [0],
			moveToJointPositions,
			jointLimitsDegrees: jointLimitsForCount(1),
		})

		typeJointValue(0, '45')
		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		expect(screen.getByTestId('status-line').textContent?.trim()).toBe('Move failed')
		expect(screen.getByTestId('status-line')).toHaveClass('text-danger-dark')

		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		expect(screen.getByTestId('status-line')).not.toHaveClass('text-danger-dark')
	})

	describe('a typed value past the joint limit', () => {
		it('is flagged on the readout before the move runs', async () => {
			await renderWithNarrowLimit()

			const message = 'Joint 0 is outside its limits, -90.00° to 90.00°.'
			expect(jointReadout(0)).toHaveAttribute('aria-invalid', 'true')
			expect(jointReadout(0)).toHaveAccessibleDescription(expect.stringContaining(message))
			expect(screen.getByRole('slider', { name: 'Joint 0' })).toHaveAccessibleDescription(message)
		})

		it('says so at once below the slider while its readout has focus', async () => {
			await renderJointPositionsEditor({
				positions: [0],
				jointLimitsDegrees: [{ minDegrees: -90, maxDegrees: 90 }],
			})

			jointReadout(0).focus()
			typeJointValue(0, '120')

			expect(await screen.findByRole('tooltip')).toHaveTextContent(
				'Joint 0 is outside its limits, -90.00° to 90.00°.'
			)
		})

		it('describes the focused readout while the message is open', async () => {
			await renderWithNarrowLimit()

			await fireEvent.focusIn(jointReadout(0))
			await screen.findByRole('tooltip')

			expect(jointReadout(0)).toHaveAccessibleDescription(
				'° Joint 0 is outside its limits, -90.00° to 90.00°.'
			)
		})

		it('is not clamped', async () => {
			const moveToJointPositions = await renderWithNarrowLimit()

			await user.click(screen.getByRole('button', { name: /move arm/iu }))

			expect(jointReadout(0)).toHaveValue(120)
			expect(moveToJointPositions).toHaveBeenCalledWith([120])
		})
	})

	it('sets every joint field to 0 when Set fields to 0 is clicked', async () => {
		await renderJointPositionsEditor({
			positions: [10, 20],
			jointLimitsDegrees: jointLimitsForCount(2),
		})

		await user.click(screen.getByRole('button', { name: 'Set fields to 0' }))

		expect(jointReadout(0)).toHaveValue(0)
		expect(jointReadout(1)).toHaveValue(0)
	})

	it('Set fields to 0 does not auto-execute', async () => {
		const moveToJointPositions = vi.fn()
		await renderJointPositionsEditor({
			positions: [30],
			moveToJointPositions,
			jointLimitsDegrees: jointLimitsForCount(1),
		})

		await user.click(screen.getByRole('button', { name: 'Set fields to 0' }))

		expect(moveToJointPositions).not.toHaveBeenCalled()
	})

	it('resets sliders to current position when Set fields to current is clicked', async () => {
		await renderJointPositionsEditor({
			positions: [10, 20],
			jointLimitsDegrees: jointLimitsForCount(2),
		})

		typeJointValue(0, '45')
		await user.click(screen.getByRole('button', { name: 'Set fields to current' }))

		expect(jointReadout(0)).toHaveValue(10)
		expect(jointReadout(1)).toHaveValue(20)
	})

	it('follows the live position in joints the user has not edited', async () => {
		const { rerender } = await renderJointPositionsEditor({
			positions: [10],
			jointLimitsDegrees: jointLimitsForCount(1),
		})

		await rerender({ positions: [20] })

		expect(jointReadout(0)).toHaveValue(20)
	})

	it('rounds a live reading to the step on the readout', async () => {
		await renderJointPositionsEditor({
			positions: [12.3456],
			jointLimitsDegrees: jointLimitsForCount(1),
		})

		expect(jointReadout(0)).toHaveValue(12.3)
	})

	it('hides the restore button of a joint the user has not edited', async () => {
		await renderJointPositionsEditor({
			positions: [10],
			jointLimitsDegrees: jointLimitsForCount(1),
		})

		expect(screen.queryByRole('button', { name: /^Reset joint 0 to / })).not.toBeInTheDocument()
	})

	describe('with an edited joint and an arm that drifts', () => {
		it('keeps the edited value', async () => {
			await renderDrifted(12)

			expect(jointReadout(0)).toHaveValue(45)
		})

		it('warns on the slider once the arm drifts past the threshold', async () => {
			await renderDrifted(12)

			expect(screen.getByRole('slider', { name: 'Joint 0' })).toHaveAccessibleDescription(
				'Arm moved 2.00° since you edited joint 0.'
			)
		})

		it('does not warn on drift under the threshold', async () => {
			await renderDrifted(10.4)

			expect(screen.getByRole('slider', { name: 'Joint 0' })).not.toHaveAccessibleDescription()
		})

		it('opens one tooltip with the drift message when the slider is focused', async () => {
			await renderDrifted(12)

			await fireEvent.focusIn(screen.getByRole('slider', { name: 'Joint 0' }))

			const tooltips = await screen.findAllByRole('tooltip')
			expect(tooltips.map((tooltip) => tooltip.textContent?.trim())).toEqual([
				'Arm moved 2.00° since you edited joint 0.',
			])
		})

		it('reads the drift message once while the tooltip is open', async () => {
			await renderDrifted(12)

			await fireEvent.focusIn(screen.getByRole('slider', { name: 'Joint 0' }))
			await screen.findByRole('tooltip')

			expect(screen.getByRole('slider', { name: 'Joint 0' })).toHaveAccessibleDescription(
				'Arm moved 2.00° since you edited joint 0.'
			)
		})
	})

	it('opens one tooltip when the reset button is focused during drift', async () => {
		const { rerender } = await renderJointPositionsEditor({
			positions: [10],
			jointLimitsDegrees: jointLimitsForCount(1),
		})

		typeJointValue(0, '45')
		await rerender({ positions: [12] })

		screen.getByRole('button', { name: 'Reset joint 0 to 12.00°' }).focus()

		const tooltips = await screen.findAllByRole('tooltip')
		expect(tooltips).toHaveLength(1)
		expect(tooltips[0]).toHaveTextContent('Reset to 12.00°')
	})

	it('resets one edited joint to the live position', async () => {
		await renderJointPositionsEditor({
			positions: [10],
			jointLimitsDegrees: jointLimitsForCount(1),
		})

		typeJointValue(0, '45')
		await user.click(screen.getByRole('button', { name: 'Reset joint 0 to 10.00°' }))

		expect(jointReadout(0)).toHaveValue(10)
	})

	describe('while the arm moves with an edited joint', () => {
		it('holds Move arm back and names why', async () => {
			await renderMovingWithEdit()

			const moveButton = screen.getByRole('button', { name: /move arm/iu })
			expect(moveButton).toHaveAttribute('aria-disabled', 'true')
			expect(moveButton).not.toHaveAttribute('disabled')
			expect(moveButton).toHaveAccessibleDescription('Wait for the arm to stop moving.')
		})

		it('announces that the arm is moving', async () => {
			await renderMovingWithEdit()

			expect(within(screen.getByRole('status')).getByText(/arm is moving/iu)).toBeInTheDocument()
		})

		it('describes only the edited joint as kept while the arm moves', async () => {
			await renderMovingWithEdit()

			expect(screen.getByRole('slider', { name: 'Joint 0' })).toHaveAccessibleDescription(
				'The arm is moving. Your edit is kept.'
			)

			expect(screen.getByRole('slider', { name: 'Joint 1' })).not.toHaveAccessibleDescription()
		})
	})

	it('sends nothing when the held-back Move arm is pressed', async () => {
		const moveToJointPositions = vi.fn()
		await renderJointPositionsEditor({
			positions: [10],
			moveToJointPositions,
			isMoving: true,
			jointLimitsDegrees: jointLimitsForCount(1),
		})

		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		expect(moveToJointPositions).not.toHaveBeenCalled()
	})

	describe('paste', () => {
		beforeEach(() => {
			vi.spyOn(globalThis.navigator.clipboard, 'readText')
		})

		it('does not auto-execute when values are pasted', async () => {
			const moveToJointPositions = vi.fn()
			await renderJointPositionsEditor({
				positions: [0],
				moveToJointPositions,
				jointLimitsDegrees: jointLimitsForCount(1),
			})

			await pasteFrom('[30]')

			expect(moveToJointPositions).not.toHaveBeenCalled()
		})

		it('clamps pasted values to jointLimitsDegrees', async () => {
			await renderJointPositionsEditor({
				positions: [0],
				jointLimitsDegrees: [{ minDegrees: -90, maxDegrees: 90 }],
			})

			await pasteFrom('[200]')

			expect(jointReadout(0)).toHaveValue(90)
		})

		it('clamps a pasted value to plus or minus 180 when a joint has no limit entry', async () => {
			await renderJointPositionsEditor({ positions: [0], jointLimitsDegrees: [] })

			await pasteFrom('[500]')

			expect(jointReadout(0)).toHaveValue(180)
		})

		it('reads pasted values as radians when Radians is selected', async () => {
			await renderJointPositionsEditor({
				positions: [0],
				jointLimitsDegrees: jointLimitsForCount(1),
			})

			await user.click(screen.getByRole('radio', { name: 'Radians' }))
			await pasteFrom('[3.14]')

			expect(jointReadout(0)).toHaveValue(3.14)
		})

		it.each([
			{ name: 'invalid JSON', clipboard: 'not json' },
			{ name: 'a list with a non-number', clipboard: '[1, "two"]' },
			{ name: 'an object', clipboard: '{"0": 1}' },
		])('rejects $name and keeps the fields', async ({ clipboard }) => {
			await renderJointPositionsEditor({
				positions: [10, 20],
				jointLimitsDegrees: jointLimitsForCount(2),
			})

			await pasteFrom(clipboard)

			expect(screen.getByText('Paste failed'), 'paste announcement').toBeInTheDocument()
			expect(readouts(2), 'readouts after the paste').toEqual([10, 20])
		})

		it('applies the first values of a list longer than the positions and ignores the rest', async () => {
			await renderJointPositionsEditor({
				positions: [10, 20],
				jointLimitsDegrees: jointLimitsForCount(2),
			})

			await pasteFrom('[30, 40, 50]')

			expect(readouts(2)).toEqual([30, 40])
		})
	})

	describe('copy', () => {
		beforeEach(() => {
			vi.spyOn(globalThis.navigator.clipboard, 'writeText').mockResolvedValue()
		})

		it('copies the positions as a list', async () => {
			await renderJointPositionsEditor({
				positions: [10, 20.5],
				jointLimitsDegrees: jointLimitsForCount(2),
			})

			await user.click(screen.getByRole('button', { name: 'Copy to clipboard' }))

			expect(navigator.clipboard.writeText).toHaveBeenCalledWith('[10.00, 20.50]')
		})

		it('copies the positions in radians when Radians is selected', async () => {
			await renderJointPositionsEditor({
				positions: [90],
				jointLimitsDegrees: jointLimitsForCount(1),
			})

			await user.click(screen.getByRole('radio', { name: 'Radians' }))
			await user.click(screen.getByRole('button', { name: 'Copy to clipboard' }))

			expect(navigator.clipboard.writeText).toHaveBeenCalledWith('[1.57]')
		})
	})

	describe('the Radians toggle', () => {
		it('shows the readout in radians', async () => {
			await renderJointPositionsEditor({
				positions: [90],
				jointLimitsDegrees: jointLimitsForCount(1),
			})

			await user.click(screen.getByRole('radio', { name: 'Radians' }))

			expect(jointReadout(0)).toHaveValue(1.57)
		})

		it('shows the slider in radians', async () => {
			await renderJointPositionsEditor({
				positions: [90],
				jointLimitsDegrees: jointLimitsForCount(1),
			})

			await user.click(screen.getByRole('radio', { name: 'Radians' }))

			expect(screen.getByRole('slider', { name: 'Joint 0' })).toHaveValue('1.57')
		})

		it('suffixes each readout with rad', async () => {
			await renderJointPositionsEditor({
				positions: [90],
				jointLimitsDegrees: jointLimitsForCount(1),
			})

			await user.click(screen.getByRole('radio', { name: 'Radians' }))

			expect(jointReadout(0)).toHaveAccessibleDescription('rad')
		})
	})

	it('bounds a joint with no limit entry to plus or minus 180 on the slider', async () => {
		await renderJointPositionsEditor({ positions: [0], jointLimitsDegrees: [] })

		const slider = screen.getByRole('slider', { name: 'Joint 0' })

		expect([slider.getAttribute('min'), slider.getAttribute('max')]).toEqual(['-180', '180'])
	})

	it('keeps edits when the mode is switched to Jogging and back', async () => {
		await renderJointPositionsEditor({
			positions: [10],
			jointLimitsDegrees: jointLimitsForCount(1),
		})

		typeJointValue(0, '45')
		await user.click(screen.getByRole('radio', { name: /jogging/iu }))
		await switchToJointPositions()

		expect(jointReadout(0)).toHaveValue(45)
	})

	describe('control mode toggle', () => {
		it('starts in Jogging', () => {
			renderSubject({
				positions: [0],
				jointLimitsDegrees: jointLimitsForCount(1),
			})

			expect(
				[
					screen.getByRole('radio', { name: /jogging/iu }).getAttribute('aria-checked'),
					screen.getByRole('radio', { name: /joint positions/iu }).getAttribute('aria-checked'),
				],
				'aria-checked of Jogging and Joint Positions'
			).toEqual(['true', 'false'])
		})

		it('shows the slider editor and hides the jog buttons when Joint Positions is selected', async () => {
			renderSubject({
				positions: [0],
				jointLimitsDegrees: jointLimitsForCount(1),
			})

			await switchToJointPositions()

			expect(screen.getByRole('slider')).toBeInTheDocument()
			expect(screen.queryByRole('button', { name: '+5°, Joint 0' })).not.toBeInTheDocument()
		})

		it('shows the jog buttons and hides the editor readouts when Jogging is selected again', async () => {
			renderSubject({
				positions: [0],
				jointLimitsDegrees: jointLimitsForCount(1),
			})

			await switchToJointPositions()
			await user.click(screen.getByRole('radio', { name: /jogging/iu }))

			expect(screen.getByRole('button', { name: '+5°, Joint 0' })).toBeInTheDocument()
			expect(screen.queryByRole('spinbutton', { name: 'Joint 0' })).not.toBeInTheDocument()
		})
	})

	describe('jogging mode', () => {
		it('hides the copy and paste controls', () => {
			renderSubject({
				positions: [0],
				jointLimitsDegrees: jointLimitsForCount(1),
			})

			expect(
				[
					screen.queryByRole('button', { name: /paste from clipboard/iu }),
					screen.queryByRole('button', { name: 'Copy to clipboard' }),
				],
				'paste and copy buttons'
			).toEqual([null, null])
		})

		it('shows the copy and paste controls once Joint Positions is selected', async () => {
			renderSubject({
				positions: [0],
				jointLimitsDegrees: jointLimitsForCount(1),
			})

			await switchToJointPositions()

			expect(
				[
					screen.queryByRole('button', { name: /paste from clipboard/iu }) !== null,
					screen.queryByRole('button', { name: 'Copy to clipboard' }) !== null,
				],
				'paste and copy buttons'
			).toEqual([true, true])
		})
	})
})
