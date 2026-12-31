import { render, screen, waitFor, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { armApi, ArmClient, commonApi } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { expectHeldBack } from '#lib/components/__tests__/fixtures/expect-held-back.js'
import {
	mutationCall,
	mutationCalls,
	queryRequest,
	resourceStatus,
	stageQuery,
	stageResourceStatuses,
	stageRobotQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../MoveToPositionControl.svelte'
import { CAUTION_SETTLE_MS } from '../useArmMoveCaution.svelte'
import { poseInputValues } from './fixtures/pose-input-values'
import { stageFrameSystem, stageWorldPose } from './fixtures/stage-robot-frames'

const worldPose = new commonApi.Pose({ x: 1, y: 2, z: 3, oX: 4, oY: 5, oZ: 6, theta: 7 })

const armPose = new commonApi.Pose({ x: 11, y: 12, z: 13, oX: 14, oY: 15, oZ: 16, theta: 17 })

let user: ReturnType<typeof userEvent.setup>

function renderSubject() {
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'part-1', resourceName: 'arm-1' } },
	})
}

function stageMotionServices(names: string[]) {
	stageResourceStatuses(
		names.map((name) => resourceStatus({ name, subtype: 'motion', type: 'service' }))
	)
}

function stageCartesianSupport(isSupported: boolean) {
	stageQuery(ArmClient, 'getProperties', {
		data: new armApi.GetPropertiesResponse({ supportCartesianCommands: isSupported }),
	})
}

async function chooseService(user: ReturnType<typeof userEvent.setup>, name: string) {
	await user.click(screen.getByRole('combobox', { name: 'Motion service name' }))
	await user.click(await screen.findByRole('option', { name }))
}

function moveArmButton() {
	return screen.getByRole('button', { name: 'Move arm' })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('MoveToPositionControl', () => {
	beforeEach(() => {
		user = userEvent.setup()
		stageFrameSystem(['arm-1'])
		stageWorldPose(worldPose)
		stageMotionServices([])
		stageCartesianSupport(true)
		stageQuery(ArmClient, 'getEndPosition', { data: armPose })
		stageQuery(ArmClient, 'isMoving', { data: false })
	})

	it('renders the MoveToPosition section heading', () => {
		renderSubject()

		expect(screen.getByRole('heading', { name: 'MoveToPosition' })).toBeInTheDocument()
	})

	it('names MoveToPosition in the error indicator when a move fails', async () => {
		renderSubject()
		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		await mutationCall('moveToPosition').reject(new Error('move failed'))

		expect(
			screen.getByRole('button', { name: 'MoveToPosition: 1 error, show details' })
		).toBeInTheDocument()
	})

	it('defaults to motion mode when a motion service can plan for the arm', () => {
		stageMotionServices(['builtin'])
		renderSubject()

		expect(screen.getByRole('radio', { name: 'Motion service' })).toBeChecked()
		expect(screen.getByText(/attempts to avoid obstacles/iu)).toBeInTheDocument()
	})

	it('hides the toggle when no motion service exists', () => {
		renderSubject()

		expect(screen.queryByRole('radiogroup', { name: 'Control mode' })).not.toBeInTheDocument()
	})

	it('shows the danger banner when no motion service exists', () => {
		renderSubject()

		expect(screen.getByRole('alert')).toHaveTextContent(
			'The arm will not avoid obstacles. Use with caution.'
		)
	})

	it('offers direct control only when the arm has no frame', () => {
		stageMotionServices(['builtin'])
		stageFrameSystem(['some-other-arm'])
		renderSubject()

		expect(screen.queryByRole('radio', { name: 'Motion service' })).not.toBeInTheDocument()
	})

	it('says why when the arm has no frame', () => {
		stageMotionServices(['builtin'])
		stageFrameSystem(['some-other-arm'])
		renderSubject()

		expect(
			screen.getByText(/arm-1 has no frame, so motion cannot plan for it/iu)
		).toBeInTheDocument()
	})

	it('still renders the pose editor when the arm has no frame', () => {
		stageMotionServices(['builtin'])
		stageFrameSystem([])
		renderSubject()

		expect(poseInputValues()).toEqual([11, 12, 13, 14, 15, 16, 17])
	})

	it('never asks for a world-frame pose the machine cannot resolve', () => {
		stageMotionServices(['builtin'])
		stageFrameSystem([])
		renderSubject()

		expect(queryRequest('getPose').options).toMatchObject({ enabled: false })
	})

	it('polls the world-frame pose so Current position does not go stale', () => {
		stageMotionServices(['builtin'])
		renderSubject()

		expect(queryRequest('getPose').options).toMatchObject({ enabled: true, refetchInterval: 500 })
	})

	it('reads the frame system once, with no timer and no stale refetch', () => {
		renderSubject()

		expect(queryRequest('frameSystemConfig').options).toEqual({
			refetchInterval: false,
			staleTime: Infinity,
		})
	})

	it('draws no banner while the frame system has not arrived', () => {
		stageFrameSystem(undefined)
		renderSubject()

		expect(screen.queryByRole('alert')).not.toBeInTheDocument()
	})

	it('polls faster while a move is in flight', async () => {
		stageMotionServices(['builtin'])
		renderSubject()

		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		expect(queryRequest('getPose').options).toMatchObject({ enabled: true, refetchInterval: 250 })
	})

	it('holds Move arm back with a reason while a move is in flight', async () => {
		stageMotionServices(['builtin'])
		renderSubject()

		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		const moveButton = screen.getByRole('button', { name: /move arm/iu })
		expect(moveButton).toHaveAttribute('aria-disabled', 'true')
		expect(moveButton).toHaveAccessibleDescription('Wait for the arm to stop moving.')
	})

	describe('after a position read fails', () => {
		it('holds Move arm back and sends nothing in direct mode', async () => {
			stageQuery(ArmClient, 'getEndPosition', { data: armPose, error: new Error('arm offline') })
			renderSubject()

			await user.click(moveArmButton())

			expectHeldBack(moveArmButton(), "Can't read the arm's position.")
			expect(mutationCalls()).toEqual([])
		})

		it('holds Move arm back and sends nothing in motion mode', async () => {
			stageMotionServices(['builtin'])
			stageRobotQuery('getPose', {
				data: new commonApi.PoseInFrame({ referenceFrame: 'world', pose: worldPose }),
				error: new Error('no transform'),
			})
			renderSubject()

			await user.click(moveArmButton())

			expectHeldBack(moveArmButton(), "Can't read the arm's position.")
			expect(mutationCalls()).toEqual([])
		})

		it('sends the newly read pose once a read succeeds', async () => {
			stageQuery(ArmClient, 'getEndPosition', { data: armPose, error: new Error('arm offline') })
			renderSubject()
			const movedPose = new commonApi.Pose({ ...armPose, x: 250 })

			stageQuery(ArmClient, 'getEndPosition', { data: movedPose })
			await tick()
			await user.click(moveArmButton())

			expect(mutationCall('moveToPosition').args).toEqual([movedPose])
		})
	})

	it('says the arm is moving while a move is in flight', async () => {
		stageMotionServices(['builtin'])
		renderSubject()

		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		expect(screen.getAllByRole('status').map((status) => status.textContent.trim())).toContain(
			'Arm is moving'
		)
	})

	it('stops saying the arm is moving when the move fails', async () => {
		stageMotionServices(['builtin'])
		renderSubject()
		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		await mutationCall('move').reject(new Error('planner failed'))

		await vi.waitFor(() => {
			expect(
				screen.getAllByRole('status').map((status) => status.textContent.trim())
			).not.toContain('Arm is moving')
		})
	})

	it('writes "Move failed" to the status line until a new move', async () => {
		stageMotionServices(['builtin'])
		renderSubject()
		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		await mutationCall('move').reject(new Error('planner failed'))

		await vi.waitFor(() => {
			expect(screen.getByTestId('status-line')).toHaveTextContent('Move failed')
		})

		expect(screen.getByTestId('status-line')).toHaveClass('text-danger-dark')

		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		expect(screen.getByTestId('status-line')).not.toHaveTextContent('Move failed')
		expect(screen.getByTestId('status-line')).not.toHaveClass('text-danger-dark')
	})

	it('reseeds the pose editor from the newly active frame when the mode changes', async () => {
		stageMotionServices(['builtin'])
		renderSubject()

		expect(poseInputValues()).toEqual([1, 2, 3, 4, 5, 6, 7])

		await user.click(screen.getByRole('radio', { name: 'Arm' }))

		expect(poseInputValues()).toEqual([11, 12, 13, 14, 15, 16, 17])
	})

	it('names the pose fields for the world frame in motion mode', () => {
		stageMotionServices(['builtin'])
		renderSubject()

		expect(screen.getByRole('group', { name: 'Pose in world frame' })).toBeInTheDocument()
	})

	it('names the pose fields for the arm frame after toggling to direct mode', async () => {
		stageMotionServices(['builtin'])
		renderSubject()

		await user.click(screen.getByRole('radio', { name: 'Arm' }))

		expect(screen.getByRole('group', { name: 'Pose in arm frame' })).toBeInTheDocument()
	})

	it('shows the danger banner after toggling to direct mode', async () => {
		stageMotionServices(['builtin'])
		renderSubject()

		await user.click(screen.getByRole('radio', { name: 'Arm' }))

		expect(
			screen.getByText(/the arm will not avoid obstacles\. use with caution/iu)
		).toBeInTheDocument()
	})

	it('routes Move arm through the motion service in motion mode', async () => {
		stageMotionServices(['builtin'])
		renderSubject()

		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		expect(mutationCalls().map((call) => [call.method, call.args])).toEqual([
			['move', [{ referenceFrame: 'world', pose: worldPose }, 'arm-1']],
		])
	})

	it('locks the toggle to motion mode when the arm does not support cartesian commands', () => {
		stageCartesianSupport(false)
		stageMotionServices(['builtin'])
		renderSubject()

		const armRadio = screen.getByRole('radio', { name: 'Arm' })

		expect(armRadio).not.toHaveAttribute('disabled')
		expect(armRadio).toHaveAttribute('aria-disabled', 'true')
		expect(armRadio).toHaveAccessibleDescription('This arm reports no cartesian commands.')
		expect(screen.getByRole('radio', { name: 'Motion service' })).toBeChecked()
	})

	it('keeps the held-back Arm item a direct child of its group, so the segments join', () => {
		stageCartesianSupport(false)
		stageMotionServices(['builtin'])
		renderSubject()

		const group = screen.getByRole('radiogroup', { name: 'Control mode' })

		for (const radio of within(group).getAllByRole('radio')) expect(radio.parentElement).toBe(group)
	})

	it('keeps the mode on motion when the held-back Arm item is clicked or Enter is pressed', async () => {
		stageCartesianSupport(false)
		stageMotionServices(['builtin'])
		renderSubject()
		const armRadio = screen.getByRole('radio', { name: 'Arm' })

		await user.click(armRadio)
		armRadio.focus()
		await user.keyboard('{Enter}')

		expect(screen.getByRole('radio', { name: 'Motion service' })).toBeChecked()
		expect(armRadio).not.toBeChecked()
	})

	it('reads the world pose with no toggle when the arm cannot take cartesian commands and no motion service exists', () => {
		stageCartesianSupport(false)
		renderSubject()

		expect(screen.queryByRole('radiogroup', { name: 'Control mode' })).not.toBeInTheDocument()
		expect(poseInputValues()).toEqual([1, 2, 3, 4, 5, 6, 7])
	})

	it('routes Move arm through the arm directly in direct mode', async () => {
		stageMotionServices(['builtin'])
		renderSubject()

		await user.click(screen.getByRole('radio', { name: 'Arm' }))
		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		expect(mutationCalls().map((call) => [call.method, call.args])).toEqual([
			['moveToPosition', [armPose]],
		])
	})

	it('routes Move arm through the arm directly when no motion service exists', async () => {
		renderSubject()

		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		expect(mutationCalls().map((call) => [call.method, call.args])).toEqual([
			['moveToPosition', [armPose]],
		])
	})

	it('hides the motion service select when only one motion service exists', () => {
		stageMotionServices(['builtin'])
		renderSubject()

		expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
	})

	it('shows the motion service select defaulting to builtin when multiple motion services exist', () => {
		stageMotionServices(['custom-motion', 'builtin'])
		renderSubject()

		expect(screen.getByRole('combobox', { name: 'Motion service name' })).toHaveTextContent(
			'builtin'
		)
	})

	it('targets the motion client at the selected non-builtin service', async () => {
		stageMotionServices(['custom-motion', 'builtin'])
		renderSubject()
		await chooseService(user, 'custom-motion')

		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		expect(mutationCall('move').name).toBe('custom-motion')
	})

	it('falls back to the default service when the picked one leaves the list, and keeps it when the pick returns', async () => {
		stageMotionServices(['custom-motion', 'builtin', 'other'])
		renderSubject()
		await chooseService(user, 'custom-motion')

		stageMotionServices(['builtin', 'other'])
		await waitFor(() => {
			expect(screen.getByRole('combobox', { name: 'Motion service name' })).toHaveTextContent(
				'builtin'
			)
		})

		stageMotionServices(['custom-motion', 'builtin', 'other'])
		await user.click(screen.getByRole('button', { name: /move arm/iu }))

		expect(mutationCall('move').name).toBe('builtin')
	})

	it('keeps the selected service across a mode switch', async () => {
		stageMotionServices(['custom-motion', 'builtin'])
		renderSubject()
		await chooseService(user, 'custom-motion')

		await user.click(screen.getByRole('radio', { name: 'Arm' }))
		await user.click(screen.getByRole('radio', { name: 'Motion service' }))

		expect(screen.getByRole('combobox', { name: 'Motion service name' })).toHaveTextContent(
			'custom-motion'
		)
	})

	describe('move caution', () => {
		const straightUp = new commonApi.Pose({ oZ: 1 })

		// One joint that turns the end of the arm in place, so a new theta is how far the joint turns.
		const turntable = new commonApi.KinematicModel({
			name: 'arm-1',
			links: [{ id: 'flange', parent: 'waist' }],
			joints: [
				{
					id: 'waist',
					parent: 'world',
					axis: { x: 0, y: 0, z: 1 },
					type: commonApi.JointType.REVOLUTE,
					limits: { min: -180, max: 180 },
				},
			],
		})

		async function settleCaution() {
			await tick()
			await vi.advanceTimersByTimeAsync(CAUTION_SETTLE_MS)
			await tick()
		}

		async function editField(name: string, value: string) {
			const input = screen.getByRole('spinbutton', { name })
			await user.clear(input)
			await user.type(input, value)
			await user.tab()
			await settleCaution()
		}

		afterEach(() => {
			vi.useRealTimers()
		})

		beforeEach(() => {
			vi.useFakeTimers()
			user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
			stageQuery(ArmClient, 'getEndPosition', { data: straightUp })
			stageQuery(ArmClient, 'getKinematicModel', { data: turntable })
			stageQuery(ArmClient, 'getJointPositions', {
				data: new armApi.JointPositions({ values: [0] }),
			})
		})

		it.each([
			{ field: 'θ', value: '120', caution: 'arm could swing widely' },
			{ field: 'X', value: '500', caution: 'could be out of reach' },
		])('says a move of $field to $value $caution', async ({ field, value, caution }) => {
			renderSubject()

			await editField(field, value)

			expect(moveArmButton()).toHaveAccessibleDescription(expect.stringContaining(caution))
		})

		it('says nothing for a small turn', async () => {
			renderSubject()

			await editField('θ', '45')

			expect(moveArmButton()).toHaveAccessibleDescription('Moves 0 mm, turns 45°')
		})

		it('drops the caution when the arm comes near the target', async () => {
			renderSubject()
			await editField('θ', '120')

			stageQuery(ArmClient, 'getEndPosition', {
				data: new commonApi.Pose({ oZ: 1, theta: 100 }),
			})
			stageQuery(ArmClient, 'getJointPositions', {
				data: new armApi.JointPositions({ values: [100] }),
			})
			await settleCaution()

			expect(moveArmButton()).toHaveAccessibleDescription('Moves 0 mm, turns 20°')
		})

		it('still sends a move it cautions about', async () => {
			renderSubject()
			await editField('X', '500')

			await user.click(moveArmButton())

			expect(mutationCall('moveToPosition').args).toEqual([expect.objectContaining({ x: 500 })])
		})

		it.each([
			{ read: 'the kinematic model', method: 'getKinematicModel' },
			{ read: 'the joint positions', method: 'getJointPositions' },
		] as const)('moves with no caution when $read cannot be read', async ({ method }) => {
			stageQuery(ArmClient, method, { error: new Error('not supported') })
			renderSubject()

			await editField('X', '500')

			expect(moveArmButton()).toHaveAccessibleDescription('Moves 500 mm')
		})
	})
})
