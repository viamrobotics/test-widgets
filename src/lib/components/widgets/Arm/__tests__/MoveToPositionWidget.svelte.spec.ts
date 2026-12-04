import { screen, within } from '@testing-library/svelte'
import { ArmClient, commonApi } from '@viamrobotics/sdk'
import {
	resourceStatus,
	stageQuery,
	stageResourceStatuses,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../MoveToPositionWidget.svelte'
import { stageFrameSystem, stageWorldPose } from './__fixtures__/stage-robot-frames'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const widestPose = new commonApi.Pose({
	x: -1234.56,
	y: -1234.56,
	z: -1234.56,
	oX: -0.7071,
	oY: -0.7071,
	oZ: -0.7071,
	theta: -179.99,
})

const stageEveryControl = () => {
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
})
