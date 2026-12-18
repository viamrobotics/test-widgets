import { screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { commonApi, MachineConnectionEvent, robotApi } from '@viamrobotics/sdk'
import { executeButton } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	queryRequest,
	stageConnectionStatus,
	stageRobotQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import MotionWidget from '../MoveMotionWidget.svelte'

const pose = { x: 1, y: 2, z: 3, oX: 0, oY: 0, oZ: 1, theta: 45 }

const widestPose = {
	x: -1234.56,
	y: 312.4,
	z: -1234.56,
	oX: -0.7071,
	oY: -0.7071,
	oZ: -0.7071,
	theta: -179.99,
}

const frames = [
	frameConfig('arm', 'base'),
	frameConfig('base', 'world'),
	frameConfig('gripper', 'arm'),
]

const STORAGE_KEY = 'test-part/test-motion/motion-move'

let user: ReturnType<typeof userEvent.setup>

function frameConfig(referenceFrame: string, parentFrame?: string) {
	return new robotApi.FrameSystemConfig({
		frame: new commonApi.Transform({
			referenceFrame,
			poseInObserverFrame:
				parentFrame === undefined
					? undefined
					: new commonApi.PoseInFrame({ referenceFrame: parentFrame }),
		}),
	})
}

function stagePose(fields: ConstructorParameters<typeof commonApi.Pose>[0]) {
	stageRobotQuery('getPose', {
		data: new commonApi.PoseInFrame({ referenceFrame: 'world', pose: new commonApi.Pose(fields) }),
	})
}

function renderWidget(props: { componentName?: string } = {}) {
	return renderInPane(MotionWidget, { resourceName: 'test-motion', props })
}

function component() {
	return screen.getByRole('combobox', { name: 'Component' })
}

function destination() {
	return screen.getByRole('combobox', { name: 'Destination frame' })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Motion Move widget', () => {
	beforeEach(() => {
		localStorage.clear()
		user = userEvent.setup()
		stageRobotQuery('frameSystemConfig', { data: frames })
		stagePose(pose)
	})

	it('selects the first frame and defaults the destination to its parent', async () => {
		await renderWidget()

		expect(component()).toHaveTextContent('arm')
		expect(destination()).toHaveTextContent('base')
	})

	it('starts on the component it is given, with its parent as the destination', async () => {
		await renderWidget({ componentName: 'gripper' })

		expect(component()).toHaveTextContent('gripper')
		expect(destination()).toHaveTextContent('arm')
		expect(queryRequest('getPose').args).toEqual(['gripper', 'arm', []])
	})

	it('starts on the first frame when the component it is given is not a movable frame', async () => {
		await renderWidget({ componentName: 'camera' })

		expect(component()).toHaveTextContent('arm')
	})

	it('reads the pose of the first frame in its parent frame', async () => {
		await renderWidget()

		expect(queryRequest('getPose').args).toEqual(['arm', 'base', []])
	})

	it('resets the destination to the parent of the component chosen next', async () => {
		await renderWidget()
		await user.click(destination())
		await user.click(screen.getByRole('option', { name: 'world' }))
		await expect.poll(() => screen.queryByRole('listbox')).toBeNull()

		await user.click(component())
		await user.click(screen.getByRole('option', { name: 'gripper' }))

		expect(destination()).toHaveTextContent('arm')
	})

	it('moves the chosen destination into the pose read', async () => {
		await renderWidget()

		await user.click(destination())
		await user.click(screen.getByRole('option', { name: 'world' }))

		expect(queryRequest('getPose').args).toEqual(['arm', 'world', []])
	})

	it('sends the move for the chosen frame and destination', async () => {
		await renderWidget()
		await user.click(destination())
		await user.click(screen.getByRole('option', { name: 'world' }))

		await user.click(executeButton())

		expect(mutationCall('move').args).toEqual([
			{ referenceFrame: 'world', pose },
			'arm',
			undefined,
			undefined,
		])
	})

	it('shows the failed move when the world state does not parse', async () => {
		localStorage.setItem(`${STORAGE_KEY}/world-state`, JSON.stringify('{'))
		await renderWidget()

		await user.click(executeButton())

		expect(screen.getByTestId('status-line')).toHaveTextContent('Move failed')
	})

	it.each([
		['empty', []],
		['not read yet', undefined],
	])('holds Execute back while the frame list is %s', async (_name, config) => {
		stageRobotQuery(
			'frameSystemConfig',
			config === undefined ? { settled: true } : { data: config }
		)

		await renderWidget()

		expect(executeButton()).toHaveAttribute('aria-disabled', 'true')
		expect(executeButton()).toHaveAccessibleDescription('Choose a component to move.')
	})

	it('shows the offline notice and no move form while the machine is not connected', async () => {
		stageConnectionStatus(MachineConnectionEvent.DISCONNECTED)

		await renderWidget()

		expect(screen.getByText(/this machine is offline/iu)).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: /execute/iu })).not.toBeInTheDocument()
	})

	it('reads the frame system once, with no timer and no stale refetch', async () => {
		await renderWidget()

		expect(queryRequest('frameSystemConfig').options).toEqual({
			refetchInterval: false,
			staleTime: Infinity,
		})
	})

	it('reads it again when Refresh frames is pressed', async () => {
		await renderWidget()
		const fetchesBefore = queryRequest('frameSystemConfig').fetches

		await user.click(screen.getByRole('button', { name: 'Refresh frames' }))

		expect(queryRequest('frameSystemConfig').fetches).toBe(fetchesBefore + 1)
	})

	it('holds Refresh back while the frames load, and says why', async () => {
		stageRobotQuery('frameSystemConfig', { data: frames, refetching: true })
		await renderWidget()
		const fetchesBefore = queryRequest('frameSystemConfig').fetches

		const refresh = screen.getByRole('button', { name: 'Refresh frames' })
		await user.click(refresh)

		expect(queryRequest('frameSystemConfig').fetches).toBe(fetchesBefore)
		expect(refresh).toHaveAccessibleDescription('Wait for the frames to finish loading.')
	})
})

describe('Motion Move widget in a 320 px pane', () => {
	beforeEach(() => {
		localStorage.clear()
		stageRobotQuery('frameSystemConfig', {
			data: [frameConfig('my-arm-with-a-long-frame-name'), frameConfig('my-gripper')],
		})

		stagePose(widestPose)
	})

	it('does not scroll horizontally with the widest pose values', async () => {
		const { pane, root } = await renderWidget()

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it('does not scroll horizontally with both folders open on a long line', async () => {
		const longLine = JSON.stringify({ obstacles: Array.from({ length: 40 }, (_, index) => index) })
		localStorage.setItem(`${STORAGE_KEY}/world-state`, JSON.stringify(longLine))
		const user = userEvent.setup()
		const { pane, root } = await renderWidget()

		await user.click(screen.getByRole('button', { name: /^World state\s*Set$/u }))
		await user.click(screen.getByRole('button', { name: 'Constraints' }))
		await expect
			.poll(() => screen.getByRole('textbox', { name: 'World state' }).textContent)
			.toContain(longLine)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
