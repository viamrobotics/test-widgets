import type { Pose } from '@viamrobotics/sdk'
import type { ComponentProps } from 'svelte'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { userEvent as browserUserEvent } from 'vitest/browser'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../MoveToPosition.svelte'
import { CAUTION_SETTLE_MS } from '../useArmMoveCaution.svelte'
import { poseInputValues } from './fixtures/pose-input-values'

const FIELD_NAMES = ['X', 'Y', 'Z', 'OX', 'OY', 'OZ', 'θ']

let user: ReturnType<typeof userEvent.setup>

const defaultPose: Pose = {
	x: 1,
	y: 2,
	z: 3,
	oX: 4,
	oY: 5,
	oZ: 6,
	theta: 7,
}

const thresholdRows: {
	field: string
	key: keyof Pose
	below: number
	above: number
	message: string
}[] = [
	{ field: 'OX', key: 'oX', below: 0.005, above: 0.02, message: 'Arm moved 0.02.' },
	{ field: 'OY', key: 'oY', below: 0.005, above: 0.02, message: 'Arm moved 0.02.' },
	{ field: 'OZ', key: 'oZ', below: 0.005, above: 0.02, message: 'Arm moved 0.02.' },
	{ field: 'θ', key: 'theta', below: 0.25, above: 0.75, message: 'Arm moved 0.75°.' },
]

function renderSubject(props: Partial<ComponentProps<typeof Subject>>) {
	return render(Subject, {
		endPosition: defaultPose,
		moveToPosition: vi.fn(),
		poseHeading: 'Pose in arm frame',
		hasReadFailed: false,
		...props,
	})
}

async function editField(name: string, value: string) {
	const input = screen.getByRole('spinbutton', { name })
	await user.clear(input)
	await user.type(input, value)
	await user.tab()
	return input
}

function editX(value: string) {
	return editField('X', value)
}

async function pasteText(text: string) {
	vi.mocked(navigator.clipboard.readText).mockResolvedValue(text)
	await user.click(screen.getByRole('button', { name: /paste from clipboard/iu }))
}

function paste(pose: Pose) {
	return pasteText(JSON.stringify(pose))
}

describe('Arm move-to-position', () => {
	beforeEach(() => {
		user = userEvent.setup()
	})

	describe('move estimate', () => {
		beforeEach(() => {
			vi.useFakeTimers()
			user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
		})

		afterEach(() => {
			vi.useRealTimers()
		})

		it.each([
			{ state: 'at rest', props: {}, estimates: 1 },
			{ state: 'moving', props: { isMoving: true }, estimates: 0 },
			{ state: 'not readable', props: { hasReadFailed: true }, estimates: 0 },
		])('runs $estimates times for an edit with the arm $state', async ({ props, estimates }) => {
			const estimate = vi.fn().mockReturnValue(undefined)
			renderSubject({ jointPositions: [0], moveEstimator: { estimate }, ...props })

			await user.click(screen.getByRole('button', { name: 'Set fields to 0' }))
			await vi.advanceTimersByTimeAsync(CAUTION_SETTLE_MS)

			expect(estimate).toHaveBeenCalledTimes(estimates)
		})
	})

	it.each(FIELD_NAMES)('renders a spinbutton named %s', (name) => {
		renderSubject({})

		expect(screen.getByRole('spinbutton', { name })).toBeInTheDocument()
	})

	it('trims pose values to 2 decimal places', () => {
		renderSubject({
			endPosition: {
				...defaultPose,
				x: 1.234_567,
				y: 2.345_678,
				z: 3.456_789,
			},
		})

		const positionInputs = screen.getAllByRole('spinbutton')

		expect(positionInputs[0]).toHaveValue(1.23)
		expect(positionInputs[1]).toHaveValue(2.35)
		expect(positionInputs[2]).toHaveValue(3.46)
	})

	it('fills every field with 0 when Set fields to 0 is clicked', async () => {
		renderSubject({})
		await editX('100')

		await user.click(screen.getByRole('button', { name: 'Set fields to 0' }))

		expect(poseInputValues()).toEqual([0, 0, 0, 0, 0, 0, 0])
	})

	it('fills every field with the current pose when Set fields to current is clicked', async () => {
		renderSubject({})
		await editX('42')

		await user.click(screen.getByRole('button', { name: 'Set fields to current' }))

		expect(poseInputValues()).toEqual([1, 2, 3, 4, 5, 6, 7])
	})

	it.each(['Set fields to 0', 'Set fields to current'])(
		'does not move the arm when %s is clicked',
		async (name) => {
			const moveToPosition = vi.fn()
			renderSubject({ moveToPosition })

			await user.click(screen.getByRole('button', { name }))

			expect(moveToPosition).not.toHaveBeenCalled()
		}
	)

	it('sends the pose with the typed X when Move arm is pressed', async () => {
		const moveToPosition = vi.fn()
		renderSubject({
			moveToPosition,
		})

		const xInput = screen.getByRole('spinbutton', { name: 'X' })
		await user.clear(xInput)
		await user.type(xInput, '5')

		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		expect(moveToPosition).toHaveBeenCalledWith({
			...defaultPose,
			x: 5,
		})
	})

	it('does not move the arm when Move arm is pressed while the arm moves', async () => {
		const moveToPosition = vi.fn()
		renderSubject({ moveToPosition, isMoving: true })

		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		expect(moveToPosition).not.toHaveBeenCalled()
	})

	it('names the pose fields with the frame heading it is given', () => {
		renderSubject({ poseHeading: 'Pose in world frame' })

		expect(screen.getByRole('group', { name: 'Pose in world frame' })).toBeInTheDocument()
	})

	it('follows the live pose in fields the user has not edited', async () => {
		const { rerender } = renderSubject({})

		await rerender({ endPosition: { ...defaultPose, x: 50 } })

		expect(screen.getAllByRole('spinbutton')[0]).toHaveValue(50)
	})

	it("names the current value on each field's restore button", async () => {
		const { rerender } = renderSubject({})
		await editX('42')

		await rerender({ endPosition: { ...defaultPose, x: 50 } })

		expect(screen.getByRole('button', { name: 'Reset X to 50.00 mm' })).toBeInTheDocument()
	})

	it('disables the restore button of a field the user has not edited', () => {
		renderSubject({})

		expect(screen.getByRole('button', { name: /^reset x to /iu })).toHaveAttribute(
			'aria-disabled',
			'true'
		)
	})

	it('keeps an edited value when a poll returns a new pose', async () => {
		const { rerender } = renderSubject({})
		const xInput = await editX('42')

		await rerender({ endPosition: { ...defaultPose, x: 1.5 } })

		expect(xInput).toHaveValue(42)
	})

	it('sends the typed number when a poll lands between selecting a field and typing', async () => {
		const moveToPosition = vi.fn()
		const { rerender } = renderSubject({ moveToPosition })
		const zInput = screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Z' })

		await browserUserEvent.click(zInput)
		zInput.select()
		await rerender({ endPosition: { ...defaultPose, z: 3.03 } })
		await browserUserEvent.keyboard('600')
		await browserUserEvent.click(screen.getByRole('button', { name: 'Move arm' }))

		expect(moveToPosition).toHaveBeenCalledWith({ ...defaultPose, z: 600 })
	})

	it('shows no drift message below the threshold', async () => {
		const { rerender } = renderSubject({})
		await editX('42')

		await rerender({ endPosition: { ...defaultPose, x: 1.5 } })

		expect(screen.queryByText(/arm moved/iu)).not.toBeInTheDocument()
	})

	it('flags an edited field once the arm drifts past the threshold', async () => {
		const { rerender } = renderSubject({})
		const xInput = await editX('42')

		await rerender({ endPosition: { ...defaultPose, x: 10 } })

		expect(xInput).toHaveAccessibleDescription(expect.stringContaining('Arm moved 9.00 mm.'))
	})

	it('warns on the drifted field alone', async () => {
		const { rerender } = renderSubject({})
		await editX('42')

		await rerender({ endPosition: { ...defaultPose, x: 10 } })

		expect(screen.getByRole('spinbutton', { name: 'Y' })).toHaveAccessibleDescription('')
		expect(screen.getAllByText(/arm moved/iu)).toHaveLength(1)
	})

	it.each(thresholdRows)('shows no drift message for $field below its threshold', async (row) => {
		const { rerender } = renderSubject({})
		await editField(row.field, '42')

		await rerender({ endPosition: { ...defaultPose, [row.key]: defaultPose[row.key] + row.below } })

		expect(screen.queryByText(/arm moved/iu)).not.toBeInTheDocument()
	})

	it.each(thresholdRows)('flags $field once the arm drifts past its threshold', async (row) => {
		const { rerender } = renderSubject({})
		const input = await editField(row.field, '42')

		await rerender({ endPosition: { ...defaultPose, [row.key]: defaultPose[row.key] + row.above } })

		expect(input).toHaveAccessibleDescription(expect.stringContaining(row.message))
	})

	it.each(['Reset X to 10.00 mm', 'Set fields to current'])(
		'clears the drift message when %s is pressed',
		async (name) => {
			const { rerender } = renderSubject({})
			await editX('42')
			await rerender({ endPosition: { ...defaultPose, x: 10 } })

			await user.click(screen.getByRole('button', { name }))

			expect(screen.queryByText(/arm moved/iu)).not.toBeInTheDocument()
		}
	)

	it('resets one edited field to the live value', async () => {
		renderSubject({})
		const xInput = await editX('42')

		await user.click(screen.getByRole('button', { name: /^reset x to /iu }))

		expect(xInput).toHaveValue(1)
		expect(screen.getByRole('button', { name: /^reset x to /iu })).toHaveAttribute(
			'aria-disabled',
			'true'
		)
	})

	it('keeps every field editable while the arm moves', async () => {
		const { rerender } = renderSubject({})
		await editX('42')

		await rerender({ isMoving: true })

		const disabledFields = screen
			.getAllByRole('spinbutton')
			.filter((input) => input.matches(':disabled'))

		expect(disabledFields).toEqual([])
	})

	it('fits a failed move beside Move arm at card width while the arm moves', async () => {
		const props = {
			endPosition: defaultPose,
			moveToPosition: vi.fn(),
			poseHeading: 'Pose in arm frame',
			isMoving: true,
			hasReadFailed: false,
			hasFailed: false,
		}
		const { root, rerenderWidget } = await renderInPane(Subject, { width: 302, props })
		const heightBefore = root.getBoundingClientRect().height

		await rerenderWidget({ ...props, hasFailed: true })

		const line = screen.getByTestId('status-line')
		const move = screen.getByRole('button', { name: /move arm/iu }).getBoundingClientRect()
		expect(line).toHaveTextContent('Move failed')
		expect(line.scrollWidth, 'text is not cut off').toBeLessThanOrEqual(line.clientWidth)
		expect(line.getBoundingClientRect().top).toBeGreaterThanOrEqual(move.top)
		expect(line.getBoundingClientRect().bottom).toBeLessThanOrEqual(move.bottom)
		expect(root.getBoundingClientRect().height).toBe(heightBefore)
	})

	describe('the distance beside Move arm', () => {
		const gripperUpPose: Pose = { x: 500, y: -300, z: 700, oX: 0, oY: 0, oZ: 1, theta: 0 }

		it('describes the button with how far the typed pose is from the arm', async () => {
			renderSubject({ endPosition: gripperUpPose })

			await editField('Z', '600')

			expect(screen.getByRole('button', { name: 'Move arm' })).toHaveAccessibleDescription(
				'Moves 100 mm'
			)
		})

		it('follows the arm once a field is edited', async () => {
			const { rerender } = renderSubject({ endPosition: gripperUpPose })
			await editField('Z', '600')

			await rerender({ endPosition: { ...gripperUpPose, z: 650 } })

			expect(screen.getByRole('button', { name: 'Move arm' })).toHaveAccessibleDescription(
				'Moves 50 mm'
			)
		})

		it.each([
			{ state: 'the arm moves', props: { isMoving: true } },
			{ state: 'the position cannot be read', props: { hasReadFailed: true } },
		])('is not drawn while $state', ({ props }) => {
			renderSubject({ endPosition: gripperUpPose, ...props })

			expect(screen.queryByText(/^Moves/u)).toBeNull()
		})

		it('stays whole beside a failed move at card width', async () => {
			const { root } = await renderInPane(Subject, {
				width: 302,
				props: {
					endPosition: gripperUpPose,
					moveToPosition: vi.fn(),
					poseHeading: 'Pose in arm frame',
					hasReadFailed: false,
					hasFailed: true,
				},
			})

			await user.click(screen.getByRole('button', { name: 'Set fields to 0' }))
			await editField('θ', '180')

			const distance = screen.getByText('Moves 911 mm, turns 180°')
			const line = screen.getByTestId('status-line')
			expect(line.scrollWidth, 'Move failed is not cut off').toBeLessThanOrEqual(line.clientWidth)
			expect(distance.scrollWidth, 'the distance is not cut off').toBeLessThanOrEqual(
				distance.clientWidth
			)
			expect(root.scrollWidth, 'the row fits the card').toBeLessThanOrEqual(root.clientWidth)
		})
	})

	it('holds Move arm back with a reason while the arm moves', async () => {
		const { rerender } = renderSubject({})

		await rerender({ isMoving: true })

		const moveButton = screen.getByRole('button', { name: /move arm/iu })
		expect(moveButton).toHaveAccessibleDescription('Wait for the arm to stop moving.')
		expect(moveButton).toHaveAttribute('aria-disabled', 'true')
		expect(moveButton).not.toHaveAttribute('disabled')
	})

	it('says the arm is moving in the status line', async () => {
		const { rerender } = renderSubject({})

		await rerender({ isMoving: true })

		expect(screen.getByRole('status')).toHaveTextContent('Arm is moving')
	})

	it('marks only edited fields while the arm moves', async () => {
		const { rerender } = renderSubject({})
		const xInput = await editX('42')

		await rerender({ isMoving: true })

		expect(xInput).toHaveAccessibleDescription(expect.stringContaining('The arm is moving.'))
		expect(screen.getByRole('spinbutton', { name: 'Y' })).toHaveAccessibleDescription('')
	})

	describe('paste', () => {
		beforeEach(() => {
			vi.spyOn(globalThis.navigator.clipboard, 'readText')
		})

		it('pins a pasted field that equals the live value, so it stops following the arm', async () => {
			const { rerender } = renderSubject({})

			await paste({ ...defaultPose, y: 20, z: 30 })
			await rerender({ endPosition: { ...defaultPose, x: 50 } })

			const [xInput, yInput, zInput] = screen.getAllByRole('spinbutton')
			expect(yInput).toHaveValue(20)
			expect(zInput).toHaveValue(30)
			expect(xInput).toHaveValue(1)
			expect(screen.getByRole('button', { name: /^reset x to /iu })).toBeInTheDocument()
		})

		it.each([
			{
				name: 'the pasted pose differs in one, so the other six stop following',
				pasted: { ...defaultPose, y: 20 },
				live: { x: 50, y: 60, z: 70, oX: 8, oY: 9, oZ: 10, theta: 11 },
				expected: [1, 20, 3, 4, 5, 6, 7],
			},
			{
				name: 'the pasted pose equals the live pose',
				pasted: defaultPose,
				live: { ...defaultPose, x: 50, theta: 90 },
				expected: [1, 2, 3, 4, 5, 6, 7],
			},
		])('pins all seven fields when $name', async ({ pasted, live, expected }) => {
			const { rerender } = renderSubject({})

			await paste(pasted)
			await rerender({ endPosition: live })

			expect(poseInputValues()).toEqual(expected)
		})

		it.each([
			{ name: 'text that is not JSON', text: 'not a pose' },
			{ name: 'a pose with missing keys', text: JSON.stringify({ x: 9, y: 9 }) },
		])('pins nothing for $name', async ({ text }) => {
			const { rerender } = renderSubject({})

			await pasteText(text)
			await rerender({ endPosition: { ...defaultPose, x: 50 } })

			expect(poseInputValues()).toEqual([50, 2, 3, 4, 5, 6, 7])
		})

		it('still follows the live pose in a field a typed edit did not touch', async () => {
			const { rerender } = renderSubject({})
			await editX('42')

			await rerender({ endPosition: { ...defaultPose, y: 20 } })

			const [, yInput] = screen.getAllByRole('spinbutton')
			expect(yInput).toHaveValue(20)
		})
	})
})
