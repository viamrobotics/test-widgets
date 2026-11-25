import { render, screen, waitFor, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { armApi, ArmClient, commonApi } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	mutationCalls,
	queryRequest,
	resourceStatus,
	stageQuery,
	stageResourceStatuses,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../MoveToPositionControl.svelte'
import { stageFrameSystem, stageWorldPose } from './__fixtures__/stage-robot-frames'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const worldPose = new commonApi.Pose({ x: 1, y: 2, z: 3, oX: 4, oY: 5, oZ: 6, theta: 7 })
const armPose = new commonApi.Pose({ x: 11, y: 12, z: 13, oX: 14, oY: 15, oZ: 16, theta: 17 })

const renderSubject = () =>
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'part-1', resourceName: 'arm-1' } },
	})

const stageMotionServices = (names: string[]) => {
	stageResourceStatuses(
		names.map((name) => resourceStatus({ name, subtype: 'motion', type: 'service' }))
	)
}

const stageCartesianSupport = (isSupported: boolean) => {
	stageQuery(ArmClient, 'getProperties', {
		data: new armApi.GetPropertiesResponse({ supportCartesianCommands: isSupported }),
	})
}

const poseInputValues = (): number[] =>
	screen.getAllByRole('spinbutton').map((input) => {
		if (!(input instanceof HTMLInputElement)) throw new Error('A spinbutton is not an input')
		return input.valueAsNumber
	})

const chooseService = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
	await user.click(screen.getByRole('combobox', { name: 'Motion service name' }))
	await user.click(await screen.findByRole('option', { name }))
}

describe('MoveToPositionControl', () => {
	let user: ReturnType<typeof userEvent.setup>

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
			screen.getByRole('button', { name: 'MoveToPosition: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})

	it('defaults to motion mode when a motion service can plan for the arm', () => {
		stageMotionServices(['builtin'])
		renderSubject()

		expect(screen.getByRole('radio', { name: 'Motion service' })).toBeChecked()
		expect(screen.getByText(/motion planning avoids obstacles/iu)).toBeInTheDocument()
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

	it('polls the frame system every 5 seconds', () => {
		renderSubject()

		expect(queryRequest('frameSystemConfig').options).toMatchObject({ refetchInterval: 5000 })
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
})
