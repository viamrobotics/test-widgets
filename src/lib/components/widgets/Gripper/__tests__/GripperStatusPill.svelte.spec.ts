import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GripperClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GripperStatusPill.svelte'
import IsHoldingSomethingWidget from '../IsHoldingSomethingWidget.svelte'
import IsMovingWidget from '../IsMovingWidget.svelte'

const props = { partID: 'test-part', resourceName: 'test-gripper' }

function renderSubject() {
	return render(Subject, { props })
}

function pill() {
	return within(screen.getByRole('group', { name: 'Gripper status' }))
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Gripper Status', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(GripperClient, 'isMoving', { data: false })
		stageQuery(GripperClient, 'isHoldingSomething', { data: false })
	})

	it('draws the Status heading', () => {
		renderSubject()

		expect(screen.getByRole('heading', { name: 'Status' })).toBeInTheDocument()
	})

	it('reads a dash on both sides when neither read returns data', () => {
		stageQuery(GripperClient, 'isMoving', { error: new Error('gripper unreachable') })
		stageQuery(GripperClient, 'isHoldingSomething', { error: new Error('gripper unreachable') })

		renderSubject()

		expect(pill().getAllByText('-')).toHaveLength(2)
	})

	it.each([
		{
			moving: true,
			holding: false,
			left: 'Moving',
			leftTone: 'badge-success',
			right: 'Empty',
			rightTone: 'badge-neutral',
		},
		{
			moving: false,
			holding: true,
			left: 'Idle',
			leftTone: 'badge-neutral',
			right: 'Holding',
			rightTone: 'badge-success',
		},
		{
			moving: false,
			holding: false,
			left: 'Idle',
			leftTone: 'badge-neutral',
			right: 'Empty',
			rightTone: 'badge-neutral',
		},
		{
			moving: true,
			holding: true,
			left: 'Moving',
			leftTone: 'badge-success',
			right: 'Holding',
			rightTone: 'badge-success',
		},
	])(
		'reads $left on the left and $right on the right while moving is $moving and holding is $holding',
		({ moving, holding, left, leftTone, right, rightTone }) => {
			stageQuery(GripperClient, 'isMoving', { data: moving })
			stageQuery(GripperClient, 'isHoldingSomething', { data: holding })

			renderSubject()

			const [leftStatus, rightStatus] = pill().getAllByRole('status')
			expect(leftStatus).toHaveTextContent(left)
			expect(leftStatus).toHaveClass(leftTone)
			expect(rightStatus).toHaveTextContent(right)
			expect(rightStatus).toHaveClass(rightTone)
		}
	)

	it('still draws the holding side when the isMoving read fails', () => {
		stageQuery(GripperClient, 'isMoving', { error: new Error('gripper unreachable') })
		stageQuery(GripperClient, 'isHoldingSomething', { data: true })

		renderSubject()

		expect(pill().getAllByRole('status')[1]).toHaveTextContent('Holding')
	})

	it('still draws the moving side when the isHoldingSomething read fails', () => {
		stageQuery(GripperClient, 'isMoving', { data: true })
		stageQuery(GripperClient, 'isHoldingSomething', { error: new Error('gripper unreachable') })

		renderSubject()

		expect(pill().getAllByRole('status')[0]).toHaveTextContent('Moving')
	})

	it('polls both reads every second by default', () => {
		renderSubject()

		expect(queryRequest('isMoving').options.refetchInterval).toBe(1000)
		expect(queryRequest('isHoldingSomething').options.refetchInterval).toBe(1000)
	})

	it('stops both polls on Pause', async () => {
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('isMoving').options.refetchInterval).toBe(false)
		expect(queryRequest('isHoldingSomething').options.refetchInterval).toBe(false)
	})

	it('refetches both reads on Refresh', async () => {
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const movingBefore = queryRequest('isMoving').fetches
		const holdingBefore = queryRequest('isHoldingSomething').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('isMoving').fetches).toBe(movingBefore + 1)
		expect(queryRequest('isHoldingSomething').fetches).toBe(holdingBefore + 1)
	})

	it('hands its pause to the IsMoving widget when that mounts after it', async () => {
		const first = renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		render(IsMovingWidget, { props })

		expect(screen.getByText('Paused')).toBeInTheDocument()
	})

	it('hands its pause to the IsHoldingSomething widget when that mounts after it', async () => {
		const first = renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		render(IsHoldingSomethingWidget, { props })

		expect(screen.getByText('Paused')).toBeInTheDocument()
	})

	it("shows a failed read in the section's error indicator", () => {
		stageQuery(GripperClient, 'isMoving', { error: new Error('gripper unreachable') })

		renderSubject()

		expect(
			screen.getByRole('button', { name: 'Status: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})

describe('Gripper Status in a 320 px pane', () => {
	it('does not scroll horizontally while it reads Moving and Holding', async () => {
		stageQuery(GripperClient, 'isMoving', { data: true })
		stageQuery(GripperClient, 'isHoldingSomething', { data: true })

		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
