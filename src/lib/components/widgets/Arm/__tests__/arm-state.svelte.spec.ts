import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import {
	armApi,
	ArmClient,
	ArmJointPositions,
	commonApi,
	type KinematicsData,
	MotionClient,
} from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	resourceStatus,
	stageQuery,
	stageResourceStatuses,
	stubClient,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { DEFAULT_JOG_QUEUE_TIMING } from '#lib/components/useJogQueue.svelte.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Jog from '../ArmJogControl.svelte'
import Joints from '../ArmJointsControl.svelte'
import StopWidget from '../StopWidget.svelte'
import ArmStateProbe from './__fixtures__/ArmStateProbe.svelte'
import { stageFrameSystem, stageWorldPose } from './__fixtures__/stage-robot-frames'

const state = vi.hoisted((): { moves: unknown[][] } => ({ moves: [] }))

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const START_POSE = { x: 300, y: 150, z: 420, oX: 0, oY: 0, oZ: 1, theta: 0 }

const JOINT_DEGREES = [10, 20, 30, 40, 0, 0]

const kinematics: KinematicsData = {
	name: 'test-arm',
	kinematic_param_type: 'SVA',
	joints: JOINT_DEGREES.map((_degrees, index) => ({
		id: `joint-${index}`,
		type: 'revolute',
		parent: 'world',
		axis: new commonApi.Vector3({ z: 1 }),
		min: -180,
		max: 180,
	})),
	links: [],
}

const untilAborted = (signal: AbortSignal | undefined) =>
	new Promise<never>((_resolve, reject) => {
		signal?.addEventListener('abort', () => {
			reject(new Error('aborted'))
		})
	})

const stageArm = () => {
	stageFrameSystem(['test-arm'])
	stageWorldPose(START_POSE)
	stageQuery(ArmClient, 'getJointPositions', {
		data: new ArmJointPositions({ values: JOINT_DEGREES }),
	})
	stageQuery(ArmClient, 'getKinematics', { data: kinematics })
	stageQuery(ArmClient, 'getProperties', {
		data: new armApi.GetPropertiesResponse({ supportManualMode: false }),
	})
	stageResourceStatuses([
		resourceStatus({ name: 'builtin', namespace: 'rdk', type: 'service', subtype: 'motion' }),
	])
	stubClient(MotionClient, {
		move: (destination, componentName, worldState, constraints, extra, callOptions) => {
			state.moves.push([destination, componentName, worldState, constraints, extra, callOptions])
			return untilAborted(callOptions?.signal)
		},
	})
}

const button = (name: string) => screen.getByRole('button', { name })

const armProps = { partID: 'test-part', resourceName: 'test-arm' }

const renderUnderOneProvider = () =>
	render(InWidgetsProvider, {
		props: { component: [Jog, Joints, ArmStateProbe, StopWidget], props: armProps },
	})

const probeOf = (resourceName: string) =>
	within(screen.getByRole('group', { name: `Arm state of ${resourceName}` }))

describe('Arm Jog and Joints under one WidgetsProvider', () => {
	let user: ReturnType<typeof userEvent.setup>

	const sendJog = async (name: string) => {
		await user.click(button(name))
		await vi.advanceTimersByTimeAsync(DEFAULT_JOG_QUEUE_TIMING.sendDebounceMs)
	}

	const startJointsMove = async () => {
		renderUnderOneProvider()
		await sendJog('+5°, Joint 0')
		expect(state.moves, 'the joint move is in flight').toHaveLength(1)
	}

	beforeEach(() => {
		localStorage.clear()
		vi.useFakeTimers()
		user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
		state.moves = []
		stageArm()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('holds the Jog buttons back while a Joints move runs', async () => {
		await startJointsMove()

		expect(button('+10 mm, Z')).toHaveAttribute('aria-disabled', 'true')
	})

	it('sends nothing on a Jog press while a Joints move runs', async () => {
		await startJointsMove()

		await sendJog('+10 mm, Z')

		expect(state.moves, 'moves after the Jog press').toHaveLength(1)
	})

	it('disables the Joints steppers and Zero while a Jog move runs', async () => {
		renderUnderOneProvider()

		await sendJog('+10 mm, Z')

		expect(button('+5°, Joint 0')).toHaveAttribute('aria-disabled', 'true')
		expect(button('Zero')).toHaveAttribute('aria-disabled', 'true')
	})

	it('shows a Joint step edited in one Joints in another Joints for the same arm', async () => {
		render(InWidgetsProvider, { props: { component: [Joints, Joints], props: armProps } })
		const [edited, other] = screen
			.getAllByRole('heading', { name: 'Joints' })
			.map((heading) => heading.closest('section'))
		if (!(edited instanceof HTMLElement) || !(other instanceof HTMLElement)) {
			throw new TypeError('Two Joints sections were not drawn')
		}
		await user.click(within(edited).getByRole('button', { name: /^Steps/u }))

		await user.tripleClick(within(edited).getByRole('spinbutton', { name: 'Joint step' }))
		await user.keyboard('10')

		expect(within(other).getByRole('button', { name: '+10°, Joint 0' })).toBeInTheDocument()
	})

	it('steps Jog by a position step written to the shared state', async () => {
		renderUnderOneProvider()

		await user.click(button('Set shared position step'))

		expect(button('+20 mm, Z')).toBeInTheDocument()
	})

	it('drops the queued Jog and Joints jogs when Stop is pressed', async () => {
		renderUnderOneProvider()
		await user.click(button('+5°, Joint 0'))
		await user.click(button('+10 mm, Z'))

		await user.click(button('Stop'))
		await vi.advanceTimersByTimeAsync(DEFAULT_JOG_QUEUE_TIMING.sendDebounceMs)

		expect(state.moves).toEqual([])
	})

	it('raises the hold cancel when Stop is pressed', async () => {
		renderUnderOneProvider()

		await user.click(button('Stop'))

		expect(screen.getByRole('status', { name: 'Hold cancels raised' })).toHaveTextContent('1')
	})

	it('sends stop while the motion group is busy', async () => {
		await startJointsMove()

		await user.click(button('Stop'))

		expect(mutationCall('stop').args).toEqual([])
	})

	it('does not lock manual mode while a motion call runs', async () => {
		renderUnderOneProvider()

		await user.click(button('Hold shared motion'))

		expect(probeOf('test-arm').getByRole('status', { name: 'Motion busy' })).toHaveTextContent(
			'true'
		)
		expect(probeOf('test-arm').getByRole('status', { name: 'Manual mode busy' })).toHaveTextContent(
			'false'
		)
	})

	it('does not lock motion while a manual-mode call runs', async () => {
		renderUnderOneProvider()

		await user.click(button('Hold shared manual mode'))

		expect(probeOf('test-arm').getByRole('status', { name: 'Manual mode busy' })).toHaveTextContent(
			'true'
		)
		expect(probeOf('test-arm').getByRole('status', { name: 'Motion busy' })).toHaveTextContent(
			'false'
		)
	})

	it('does not share a position step between two arms', async () => {
		render(InWidgetsProvider, {
			props: {
				component: [
					{ component: ArmStateProbe, props: { partID: 'test-part', resourceName: 'arm-1' } },
					{ component: ArmStateProbe, props: { partID: 'test-part', resourceName: 'arm-2' } },
				],
				props: armProps,
			},
		})

		await user.click(probeOf('arm-1').getByRole('button', { name: 'Set shared position step' }))

		expect(probeOf('arm-1').getByRole('status', { name: 'Position step' })).toHaveTextContent('20')
		expect(probeOf('arm-2').getByRole('status', { name: 'Position step' })).not.toHaveTextContent(
			'20'
		)
	})
})
