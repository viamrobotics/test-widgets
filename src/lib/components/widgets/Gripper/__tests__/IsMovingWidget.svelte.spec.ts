import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GripperClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import GripperStatusPill from '../GripperStatusPill.svelte'
import Subject from '../IsMovingWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const props = { partID: 'test-part', resourceName: 'test-gripper' }

describe('Gripper IsMoving widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(GripperClient, 'isMoving', { data: true })
	})

	it('reads isMoving from its gripper and shows the answer', () => {
		render(Subject, { props })

		expect(queryRequest('isMoving')).toMatchObject({ name: 'test-gripper', partID: 'test-part' })
		expect(screen.getByText('Moving')).toHaveRole('status')
	})

	it('keeps a paused rate under gripper/isMoving, which the status pill reads on a remount', async () => {
		const first = render(Subject, { props })
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		render(GripperStatusPill, { props })

		expect(screen.getByText('Paused')).toBeInTheDocument()
	})
})

describe('Gripper IsMoving widget in a 320 px pane', () => {
	it('does not scroll horizontally while the gripper moves', async () => {
		stageQuery(GripperClient, 'isMoving', { data: true })

		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
