import { screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { armApi, ArmClient, commonApi } from '@viamrobotics/sdk'
import {
	resourceStatus,
	stageQuery,
	stageResourceStatuses,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../MoveToPositionWidget.svelte'
import { stageFrameSystem, stageWorldPose } from './fixtures/stage-robot-frames'

const widestPose = new commonApi.Pose({
	x: -1234.56,
	y: -1234.56,
	z: -1234.56,
	oX: -0.7071,
	oY: -0.7071,
	oZ: -0.7071,
	theta: -179.99,
})

function stageEveryControl() {
	stageResourceStatuses(
		['builtin', 'custom-motion'].map((name) =>
			resourceStatus({ name, subtype: 'motion', type: 'service' })
		)
	)

	stageFrameSystem(['test-arm'])
	stageWorldPose(widestPose)
	stageQuery(ArmClient, 'getEndPosition', { data: widestPose })
	stageQuery(ArmClient, 'isMoving', { data: false })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Arm MoveToPosition widget in a 320 px pane', () => {
	it('does not scroll horizontally with the widest pose values and every control drawn', async () => {
		stageEveryControl()
		const { pane, root } = await renderInPane(Subject, { resourceName: 'test-arm' })

		const spinbuttons = await screen.findAllByRole('spinbutton')
		expect([
			within(screen.getByRole('radiogroup', { name: 'Control mode' })).getAllByRole('radio').length,
			screen.getAllByRole('combobox').length,
			spinbuttons.length,
		]).toEqual([2, 1, 7])

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it('keeps Move arm in place and does not scroll when the caution arrives', async () => {
		stageEveryControl()
		stageQuery(ArmClient, 'getKinematicModel', {
			data: new commonApi.KinematicModel({
				links: [{ id: 'flange', parent: 'waist' }],
				joints: [
					{
						id: 'waist',
						parent: 'world',
						axis: { x: 0, y: 0, z: 1 },
						type: commonApi.JointType.REVOLUTE,
					},
				],
			}),
		})
		stageQuery(ArmClient, 'getJointPositions', {
			data: new armApi.JointPositions({ values: [0] }),
		})
		const { pane, root } = await renderInPane(Subject, { resourceName: 'test-arm' })
		const moveArm = await screen.findByRole('button', { name: 'Move arm' })
		const before = moveArm.getBoundingClientRect()

		await userEvent.click(screen.getByRole('button', { name: 'Set fields to 0' }))

		await screen.findByText(/could be out of reach/)
		expect(moveArm).toHaveAccessibleDescription(expect.stringContaining('could be out of reach'))
		const after = moveArm.getBoundingClientRect()
		expect([after.x, after.y, after.height]).toEqual([before.x, before.y, before.height])
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
