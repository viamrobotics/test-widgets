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
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import {
	mutationCall,
	mutationCalls,
	resourceStatus,
	stageQuery,
	stageResourceStatuses,
	stubClient,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { DEFAULT_JOG_QUEUE_TIMING } from '#lib/components/useJogQueue.svelte.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { MoveLog } from './fixtures/move-log'

import Jog from '../ArmJogControl.svelte'
import Joints from '../ArmJointsControl.svelte'
import MoveToJointPositionsWidget from '../MoveToJointPositionsWidget.svelte'
import StopWidget from '../StopWidget.svelte'
import ArmStateProbe from './fixtures/ArmStateProbe.svelte'
import { stepper } from './fixtures/jog-locators'
import { stageFrameSystem, stageWorldPose } from './fixtures/stage-robot-frames'

const state = vi.hoisted((): MoveLog => ({ moves: [] }))

let user: ReturnType<typeof userEvent.setup>

const startPose = { x: 300, y: 150, z: 420, oX: 0, oY: 0, oZ: 1, theta: 0 }

const jointDegrees = [10, 20, 30, 40, 0, 0]

const kinematics: KinematicsData = {
	name: 'test-arm',
	kinematic_param_type: 'SVA',
	joints: jointDegrees.map((_degrees, index) => ({
		id: `joint-${index}`,
		type: 'revolute',
		parent: 'world',
		axis: new commonApi.Vector3({ z: 1 }),
		min: -180,
		max: 180,
	})),
	links: [],
}

const armProps = { partID: 'test-part', resourceName: 'test-arm' }

function untilAborted(signal: AbortSignal | undefined) {
	return new Promise<never>((_resolve, reject) => {
		signal?.addEventListener('abort', () => {
			reject(new Error('aborted'))
		})
	})
}

function stageArm() {
	stageFrameSystem(['test-arm'])
	stageWorldPose(startPose)
	stageQuery(ArmClient, 'getJointPositions', {
		data: new ArmJointPositions({ values: jointDegrees }),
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

function renderUnderOneProvider() {
	render(InWidgetsProvider, {
		props: { component: [Jog, Joints, ArmStateProbe, StopWidget], props: armProps },
	})
}

function probeOf(resourceName: string) {
	return within(screen.getByRole('group', { name: `Arm state of ${resourceName}` }))
}

async function sendJog(name: string) {
	await user.click(stepper(name))
	await vi.advanceTimersByTimeAsync(DEFAULT_JOG_QUEUE_TIMING.sendDebounceMs)
}

async function startJointsMove() {
	renderUnderOneProvider()
	await sendJog('+5°, Joint 0')
	expect(state.moves, 'the joint move is in flight').toHaveLength(1)
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Arm Jog and Joints under one WidgetsProvider', () => {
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

		expect(stepper('+10 mm, Z')).toHaveAttribute('aria-disabled', 'true')
	})

	it('sends nothing on a Jog press while a Joints move runs', async () => {
		await startJointsMove()

		await sendJog('+10 mm, Z')

		expect(state.moves, 'moves after the Jog press').toHaveLength(1)
	})

	it('disables the Joints steppers and Zero while a Jog move runs', async () => {
		renderUnderOneProvider()

		await sendJog('+10 mm, Z')

		expect(stepper('+5°, Joint 0')).toHaveAttribute('aria-disabled', 'true')
		expect(stepper('Zero')).toHaveAttribute('aria-disabled', 'true')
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

		await user.click(stepper('Set shared position step'))

		expect(stepper('+20 mm, Z')).toBeInTheDocument()
	})

	it('drops the queued Jog and Joints jogs when Stop is pressed', async () => {
		renderUnderOneProvider()
		await user.click(stepper('+5°, Joint 0'))
		await user.click(stepper('+10 mm, Z'))

		await user.click(stepper('Stop'))
		await vi.advanceTimersByTimeAsync(DEFAULT_JOG_QUEUE_TIMING.sendDebounceMs)

		expect(state.moves).toEqual([])
	})

	it('drops the queued MoveToJointPositions jog when Stop is pressed', async () => {
		render(InWidgetsProvider, {
			props: { component: [MoveToJointPositionsWidget, StopWidget], props: armProps },
		})
		await user.click(stepper('+5°, Joint 0'))

		await user.click(stepper('Stop'))
		await vi.advanceTimersByTimeAsync(DEFAULT_JOG_QUEUE_TIMING.sendDebounceMs)

		expect(mutationCalls().map((call) => call.method)).toEqual(['stop'])
	})

	it('raises the hold cancel when Stop is pressed', async () => {
		renderUnderOneProvider()

		await user.click(stepper('Stop'))

		expect(screen.getByRole('status', { name: 'Hold cancels raised' })).toHaveTextContent('1')
	})

	it('sends stop while the motion group is busy', async () => {
		await startJointsMove()

		await user.click(stepper('Stop'))

		expect(mutationCall('stop').args).toEqual([])
	})

	it('does not lock manual mode while a motion call runs', async () => {
		renderUnderOneProvider()

		await user.click(stepper('Hold shared motion'))

		expect(probeOf('test-arm').getByRole('status', { name: 'Motion busy' })).toHaveTextContent(
			'true'
		)

		expect(probeOf('test-arm').getByRole('status', { name: 'Manual mode busy' })).toHaveTextContent(
			'false'
		)
	})

	it('does not lock motion while a manual-mode call runs', async () => {
		renderUnderOneProvider()

		await user.click(stepper('Hold shared manual mode'))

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
