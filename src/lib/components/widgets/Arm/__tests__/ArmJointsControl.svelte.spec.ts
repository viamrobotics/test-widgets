import type { KinematicsData } from '@viamrobotics/sdk'

import { fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { armApi, ArmClient, MotionClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCalls,
	resourceStatus,
	stageQuery,
	stageResourceStatuses,
	stubClient,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { DEFAULT_JOG_QUEUE_TIMING } from '#lib/components/useJogQueue.svelte.js'
import { tick } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../ArmJointsControl.svelte'
import Stop from '../StopWidget.svelte'
import { stageWorldPose } from './__fixtures__/stage-robot-frames'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const CALL_OPTIONS_HEADERS = { 'x-test-call-option': 'carried' }
const JOINT_DEGREES = [10, 20, 178, 180, 0, 0]
const HOME_STORAGE_KEY = 'test-part/test-arm/arm-home'
const STEPPER_NAME = /^[−+]5°, Joint \d$/u
const ERROR_INDICATOR_NAME = 'Joints: 1 error, copy to clipboard'

const recorded: { moves: unknown[][] } = { moves: [] }

const untilAborted = (signal: unknown) =>
	new Promise<never>((_resolve, reject) => {
		if (signal instanceof AbortSignal) {
			signal.addEventListener('abort', () => {
				reject(new Error('aborted'))
			})
		}
	})

type MoveOutcome = 'hang' | 'succeed' | 'fail'

const MOVE_RESULTS: Record<MoveOutcome, (signal: unknown) => Promise<boolean>> = {
	hang: untilAborted,
	succeed: () => Promise.resolve(true),
	fail: () => Promise.reject(new Error('move failed')),
}

const stubMotion = (outcome: MoveOutcome = 'hang') => {
	stubClient(
		MotionClient,
		{
			callOptions: { headers: CALL_OPTIONS_HEADERS },
			move: (...args: unknown[]): Promise<boolean> => {
				recorded.moves.push(args)
				const options = args.at(-1)
				const signal =
					typeof options === 'object' && options !== null && 'signal' in options
						? options.signal
						: undefined
				return MOVE_RESULTS[outcome](signal)
			},
		},
		{ name: 'builtin' }
	)
}

const kinematics = (joints: { min: number; max: number }[]): KinematicsData => ({
	name: 'test-arm',
	kinematic_param_type: 'SVA',
	joints: joints.map(({ min, max }, index) => ({
		id: `joint-${index}`,
		type: 'revolute',
		parent: 'world',
		axis: { x: 0, y: 0, z: 1 },
		min,
		max,
	})),
	links: [],
})

interface ArmStage {
	hasKinematics?: boolean
	hasJointPositions?: boolean
	supportManualMode?: boolean
	isManualMode?: boolean
	motionServiceNames?: string[]
}

const stageArm = ({
	hasKinematics = true,
	hasJointPositions = true,
	supportManualMode = false,
	isManualMode = false,
	motionServiceNames = ['builtin'],
}: ArmStage = {}) => {
	stageResourceStatuses(
		motionServiceNames.map((name) => resourceStatus({ name, subtype: 'motion', type: 'service' }))
	)
	stageQuery(
		ArmClient,
		'getJointPositions',
		hasJointPositions
			? { data: new armApi.JointPositions({ values: JOINT_DEGREES }) }
			: { error: new Error('no joint positions') }
	)
	stageQuery(
		ArmClient,
		'getKinematics',
		hasKinematics
			? { data: kinematics(JOINT_DEGREES.map(() => ({ min: -180, max: 180 }))) }
			: { error: new Error('no kinematics') }
	)
	stageQuery(ArmClient, 'getProperties', {
		data: new armApi.GetPropertiesResponse({ supportManualMode }),
	})
	stageQuery(ArmClient, 'getManualMode', { data: isManualMode })
	stageQuery(ArmClient, 'isMoving', { data: false })
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value)

const isNumberList = (value: unknown): value is number[] =>
	Array.isArray(value) && value.every((entry) => typeof entry === 'number')

const goalRadians = (extra: unknown): number[] | undefined => {
	if (!isRecord(extra) || !isRecord(extra.goal_state)) return undefined
	const { configuration } = extra.goal_state
	if (!isRecord(configuration)) return undefined
	const goal = configuration['test-arm']
	return isNumberList(goal) ? goal : undefined
}

const movedGoals = () => recorded.moves.map((args) => goalRadians(args[4]))

const expectGoalCloseTo = (goal: number[] | undefined, expected: number[]) => {
	expect(goal, 'the goal sent').toHaveLength(expected.length)
	for (const [joint, radians] of expected.entries()) {
		expect(goal?.[joint], `joint ${joint} in radians`).toBeCloseTo(radians, 6)
	}
}

const stopCalls = () => mutationCalls().filter((call) => call.method === 'stop')

const describedBy = (element: HTMLElement) =>
	(element.getAttribute('aria-describedby') ?? '')
		.split(' ')
		.map((id) => document.querySelector(`#${CSS.escape(id)}`)?.textContent ?? '')
		.join(' ')

const renderSubject = () =>
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-arm' } },
	})

const stepper = (name: string) => screen.getByRole('button', { name })

const steppers = () => screen.getAllByRole('button', { name: STEPPER_NAME })

const notAriaDisabled = (buttons: HTMLElement[]) =>
	buttons
		.filter((button) => button.getAttribute('aria-disabled') !== 'true')
		.map((button) => button.getAttribute('aria-label'))

describe('ArmJointsControl', () => {
	let user: ReturnType<typeof userEvent.setup>

	beforeEach(() => {
		vi.useFakeTimers()
		localStorage.clear()
		user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
		stageWorldPose({ x: 1, y: 2, z: 3, oX: 0, oY: 0, oZ: 1, theta: 0 })
		recorded.moves = []
		stageArm()
		stubMotion()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	const settle = async () => {
		await vi.advanceTimersByTimeAsync(0)
		await tick()
	}

	const pressAndHold = async (name: string) => {
		await user.pointer({ target: stepper(name), keys: '[MouseLeft>]' })
		await settle()
	}

	const release = async () => {
		await user.pointer({ keys: '[/MouseLeft]' })
		await settle()
	}

	const waitOutDebounce = async () => {
		await vi.advanceTimersByTimeAsync(DEFAULT_JOG_QUEUE_TIMING.sendDebounceMs)
		await tick()
	}

	const tapAndSend = async (name: string) => {
		await user.click(stepper(name))
		await waitOutDebounce()
	}

	const jointBadge = (joint: number) =>
		within(screen.getByRole('group', { name: `Joint ${joint}` })).getByTestId('jog-move')

	it("shows each joint's angle", () => {
		renderSubject()

		expect(
			screen
				.getAllByRole('group', { name: /^Joint \d$/u })
				.map((group) => /\d+\.\d{2}°/u.exec(group.textContent ?? '')?.[0])
		).toEqual(['10.00°', '20.00°', '178.00°', '180.00°', '0.00°', '0.00°'])
	})

	it('draws a slider per joint once the limits load', () => {
		renderSubject()

		expect(screen.getAllByRole('slider', { name: /^Joint \d$/u })).toHaveLength(6)
	})

	describe('a joint slider drag', () => {
		const dragJoint0To90 = async () => {
			await fireEvent.input(screen.getByRole('slider', { name: 'Joint 0' }), {
				target: { value: '90' },
			})
		}

		it('badges the joint with the dragged target', async () => {
			renderSubject()

			await dragJoint0To90()

			expect(jointBadge(0)).toMatchTextContent('90.00°')
		})

		it('sends nothing while the drag holds on', async () => {
			renderSubject()

			await dragJoint0To90()
			await waitOutDebounce()

			expect(recorded.moves).toEqual([])
		})

		it('sends one move to the dragged target once the drag lets go', async () => {
			renderSubject()

			await dragJoint0To90()
			await fireEvent.change(screen.getByRole('slider', { name: 'Joint 0' }))
			await waitOutDebounce()

			expect(movedGoals()).toHaveLength(1)
			expectGoalCloseTo(movedGoals()[0], [1.570_796, 0.349_066, 3.106_686, 3.141_593, 0, 0])
		})
	})

	it('moves joint 1 to its start plus 5° with every other joint held', async () => {
		renderSubject()

		await tapAndSend('+5°, Joint 1')

		expect(movedGoals()).toHaveLength(1)
		expectGoalCloseTo(movedGoals()[0], [0.174_533, 0.436_332, 3.106_686, 3.141_593, 0, 0])
	})

	it('moves joint 0 to its start minus 5° when the decrease stepper is pressed', async () => {
		renderSubject()

		await tapAndSend('−5°, Joint 0')

		expect(movedGoals()).toHaveLength(1)
		expectGoalCloseTo(movedGoals()[0], [0.087_266, 0.349_066, 3.106_686, 3.141_593, 0, 0])
	})

	it('clamps a step from 178° to the 180° limit', async () => {
		renderSubject()

		await tapAndSend('+5°, Joint 2')

		expect(movedGoals()).toHaveLength(1)
		expectGoalCloseTo(movedGoals()[0], [0.174_533, 0.349_066, 3.141_593, 3.141_593, 0, 0])
	})

	it('changes the goal when the joint step size changes', async () => {
		renderSubject()

		await user.click(screen.getByRole('button', { name: /^Steps/u }))
		const field = screen.getByRole('spinbutton', { name: 'Joint step' })
		await user.clear(field)
		await user.type(field, '10')
		await tapAndSend('+10°, Joint 1')

		expect(movedGoals()).toHaveLength(1)
		expectGoalCloseTo(movedGoals()[0], [0.174_533, 0.523_599, 3.106_686, 3.141_593, 0, 0])
	})

	it('sends one move with the total of quick taps', async () => {
		renderSubject()

		await user.click(stepper('+5°, Joint 1'))
		await user.click(stepper('+5°, Joint 1'))
		await waitOutDebounce()

		expect(movedGoals()).toHaveLength(1)
		expectGoalCloseTo(movedGoals()[0], [0.174_533, 0.523_599, 3.106_686, 3.141_593, 0, 0])
	})

	it('sends nothing for a press at the limit', async () => {
		renderSubject()

		await tapAndSend('+5°, Joint 3')

		expect(recorded.moves).toEqual([])
	})

	describe('a hold that runs into the limit', () => {
		const holdPastLimit = async () => {
			await pressAndHold('+5°, Joint 2')
			await vi.advanceTimersByTimeAsync(
				DEFAULT_JOG_QUEUE_TIMING.holdRepeatDelayMs +
					2 * DEFAULT_JOG_QUEUE_TIMING.holdRepeatIntervalMs
			)
		}

		it('stops the badge target at the limit', async () => {
			renderSubject()

			await holdPastLimit()

			expect(jointBadge(2)).toMatchTextContent('180.00°')
		})

		it('lists no error', async () => {
			renderSubject()

			await holdPastLimit()

			expect(screen.queryByRole('button', { name: ERROR_INDICATOR_NAME })).not.toBeInTheDocument()
		})
	})

	describe('a held joint stepper', () => {
		it('badges the joint with the queued target', async () => {
			renderSubject()

			await pressAndHold('+5°, Joint 0')

			expect(jointBadge(0)).toMatchTextContent('15.00°')
		})

		it('draws the queued badge without the pending style', async () => {
			renderSubject()

			await pressAndHold('+5°, Joint 0')

			expect(jointBadge(0)).not.toHaveClass('bg-pending-light')
		})

		it('sends no move while it stays held', async () => {
			renderSubject()

			await pressAndHold('+5°, Joint 0')
			await vi.advanceTimersByTimeAsync(
				DEFAULT_JOG_QUEUE_TIMING.holdRepeatDelayMs +
					4 * DEFAULT_JOG_QUEUE_TIMING.holdRepeatIntervalMs
			)

			expect(recorded.moves).toEqual([])
		})

		it('sends one move with the held total once released', async () => {
			renderSubject()

			await pressAndHold('+5°, Joint 0')
			await vi.advanceTimersByTimeAsync(
				DEFAULT_JOG_QUEUE_TIMING.holdRepeatDelayMs +
					2 * DEFAULT_JOG_QUEUE_TIMING.holdRepeatIntervalMs
			)
			await release()
			await waitOutDebounce()

			expect(movedGoals(), 'three 5° steps from 10° reach 25°').toHaveLength(1)
			expectGoalCloseTo(movedGoals()[0], [0.436_332, 0.349_066, 3.106_686, 3.141_593, 0, 0])
		})

		it('sends no arm stop on release', async () => {
			renderSubject()

			await pressAndHold('+5°, Joint 0')
			await vi.advanceTimersByTimeAsync(DEFAULT_JOG_QUEUE_TIMING.holdRepeatDelayMs)
			await release()
			await waitOutDebounce()

			expect(stopCalls()).toEqual([])
		})

		it('leaves another joint stepper live while the jog queues', async () => {
			renderSubject()

			await pressAndHold('+5°, Joint 0')

			expect(stepper('+5°, Joint 1')).not.toHaveAttribute('aria-disabled')
		})
	})

	describe('a jog whose move never settles', () => {
		it('says which joint is moving, and to where, in the status line', async () => {
			renderSubject()

			await tapAndSend('+5°, Joint 0')

			expect(screen.getByTestId('status-line')).toHaveTextContent('Moving Joint 0 to 15.00°')
		})

		it('badges the joint as pending', async () => {
			renderSubject()

			await tapAndSend('+5°, Joint 0')

			expect(jointBadge(0)).toHaveClass('bg-pending-light')
		})

		it('holds another joint stepper back', async () => {
			renderSubject()

			await tapAndSend('+5°, Joint 0')

			expect(stepper('+5°, Joint 1')).toHaveAttribute('aria-disabled', 'true')
		})

		it('holds Zero back with the move in flight as the reason', async () => {
			renderSubject()

			await tapAndSend('+5°, Joint 0')

			expect(stepper('Zero')).toHaveAccessibleDescription('Wait for the move in flight to finish.')
		})
	})

	describe('a queued jog', () => {
		it('is dropped when manual mode turns on', async () => {
			stageArm({ supportManualMode: true })
			renderSubject()
			await user.click(stepper('+5°, Joint 0'))

			stageQuery(ArmClient, 'getManualMode', { data: true })
			await settle()
			await waitOutDebounce()

			expect(recorded.moves).toEqual([])
		})

		it('is dropped when the widget unmounts', async () => {
			const { unmount } = renderSubject()
			await user.click(stepper('+5°, Joint 0'))

			unmount()
			await waitOutDebounce()

			expect(recorded.moves).toEqual([])
		})

		it('is dropped when the Stop widget beside the control is pressed', async () => {
			render(InWidgetsProvider, {
				props: {
					component: [Subject, Stop],
					props: { partID: 'test-part', resourceName: 'test-arm' },
				},
			})
			await user.click(stepper('+5°, Joint 0'))

			await user.click(screen.getByRole('button', { name: /^stop$/iu }))
			await waitOutDebounce()

			expect(recorded.moves).toEqual([])
		})
	})

	describe('while manual mode is on', () => {
		beforeEach(() => {
			stageArm({ supportManualMode: true, isManualMode: true })
		})

		it('describes a joint stepper and Zero with the manual mode line', () => {
			renderSubject()

			expect(stepper('+5°, Joint 0')).toHaveAccessibleDescription(
				expect.stringContaining('Exit manual mode to move')
			)
			expect(stepper('Zero')).toHaveAccessibleDescription('Exit manual mode to move')
		})

		it('marks every stepper aria-disabled', () => {
			renderSubject()

			expect(steppers()).toHaveLength(12)
			expect(notAriaDisabled(steppers()), 'steppers not aria-disabled').toEqual([])
		})

		it('marks Zero aria-disabled', () => {
			renderSubject()

			expect(stepper('Zero')).toHaveAttribute('aria-disabled', 'true')
		})
	})

	describe('before the joint limits load', () => {
		beforeEach(() => {
			stageArm({ hasKinematics: false })
		})

		it('holds every joint stepper back', () => {
			renderSubject()

			expect(steppers()).toHaveLength(12)
			expect(notAriaDisabled(steppers()), 'steppers not aria-disabled').toEqual([])
		})

		it('says why on every joint stepper', () => {
			renderSubject()

			expect(
				steppers()
					.filter(
						(button) => !describedBy(button).includes('Waiting for the joint limits to load.')
					)
					.map((button) => button.getAttribute('aria-label')),
				'steppers without the reason'
			).toEqual([])
		})

		it('sends no jog from a press, so none goes out unclamped', async () => {
			renderSubject()

			await tapAndSend('+5°, Joint 1')

			expect(recorded.moves).toEqual([])
		})

		it('does not hold Zero back, since it moves to fixed goals', () => {
			renderSubject()

			expect(stepper('Zero')).not.toHaveAttribute('aria-disabled')
		})
	})

	it('holds back only the stepper at its limit once the joint limits have loaded', () => {
		renderSubject()

		expect(
			steppers()
				.filter((button) => button.getAttribute('aria-disabled') === 'true')
				.map((button) => button.getAttribute('aria-label')),
			'steppers held back'
		).toEqual(['+5°, Joint 3'])
	})

	it('does not say the joint limits are loading once they have loaded', () => {
		renderSubject()

		expect(screen.queryByText('Waiting for the joint limits to load.')).not.toBeInTheDocument()
	})

	describe('the motion client call options', () => {
		it('arrive with the move a joint jog sends', async () => {
			renderSubject()

			await tapAndSend('+5°, Joint 1')

			expect(recorded.moves[0]?.at(-1)).toMatchObject({ headers: CALL_OPTIONS_HEADERS })
		})

		it('arrive with the move that Zero sends', async () => {
			renderSubject()

			await user.pointer({ target: stepper('Zero'), keys: '[MouseLeft>]' })

			expect(recorded.moves[0]?.at(-1)).toMatchObject({ headers: CALL_OPTIONS_HEADERS })
		})
	})

	it('holds Set current as home back until the joint positions load, and says why', async () => {
		stageArm({ hasJointPositions: false })
		renderSubject()

		const setHome = stepper('Set current as home')
		expect(setHome).toHaveAttribute('aria-disabled', 'true')
		expect(setHome).toHaveAccessibleDescription('Wait for the joint positions to load.')
		await user.click(setHome)

		expect(screen.queryByRole('button', { name: 'Home' })).not.toBeInTheDocument()
	})

	describe('Zero', () => {
		it('moves to all zeros while it is held', async () => {
			renderSubject()

			await user.pointer({ target: stepper('Zero'), keys: '[MouseLeft>]' })

			expect(recorded.moves.map((args) => goalRadians(args[4]))).toEqual([[0, 0, 0, 0, 0, 0]])
		})

		it('says it is moving to Zero while it is held', async () => {
			renderSubject()

			await user.pointer({ target: stepper('Zero'), keys: '[MouseLeft>]' })

			expect(screen.getByTestId('status-line')).toHaveTextContent('Moving to Zero')
		})

		it('sends no arm stop while it is held', async () => {
			renderSubject()

			await user.pointer({ target: stepper('Zero'), keys: '[MouseLeft>]' })

			expect(stopCalls()).toEqual([])
		})

		it('sends the arm stop on release', async () => {
			renderSubject()

			await user.pointer({ target: stepper('Zero'), keys: '[MouseLeft>]' })
			await user.pointer({ keys: '[/MouseLeft]' })

			expect(stopCalls().map((call) => call.args)).toEqual([[]])
		})

		it('is held back with the pose reason when no pose has loaded', () => {
			stageWorldPose(undefined)
			renderSubject()

			expect(stepper('Zero')).toHaveAccessibleDescription('Wait for the arm pose to load.')
		})
	})

	describe('Home', () => {
		it('shows only once Set current as home saves one', async () => {
			renderSubject()
			expect(screen.queryByRole('button', { name: 'Home' })).not.toBeInTheDocument()

			await user.click(stepper('Set current as home'))

			expect(stepper('Home')).toBeInTheDocument()
		})

		it('moves to the saved joint positions while it is held', async () => {
			renderSubject()
			await user.click(stepper('Set current as home'))

			await user.pointer({ target: stepper('Home'), keys: '[MouseLeft>]' })

			expect(recorded.moves).toHaveLength(1)
			expectGoalCloseTo(
				goalRadians(recorded.moves[0]?.[4]),
				[0.174_533, 0.349_066, 3.106_686, 3.141_593, 0, 0]
			)
		})

		it('is held back with the pose reason when no pose has loaded', () => {
			localStorage.setItem(HOME_STORAGE_KEY, JSON.stringify([1, 2, 3, 4, 5, 6]))
			stageWorldPose(undefined)
			renderSubject()

			expect(stepper('Home')).toHaveAccessibleDescription('Wait for the arm pose to load.')
		})
	})

	it('offers the joint step in the Steps folder and not the position or orientation step', async () => {
		renderSubject()

		await user.click(screen.getByRole('button', { name: /^Steps/u }))

		expect(
			[
				screen.queryByRole('spinbutton', { name: 'Joint step' }) !== null,
				screen.queryByRole('spinbutton', { name: 'Position step' }) !== null,
				screen.queryByRole('spinbutton', { name: 'Orientation step' }) !== null,
			],
			'joint, position and orientation steps offered'
		).toEqual([true, false, false])
	})

	it('shows the builtin requirement and no rows on another motion service', () => {
		stageArm({ motionServiceNames: ['custom-motion'] })
		renderSubject()

		expect(screen.getByText('Joint jogging needs the builtin motion service.')).toBeInTheDocument()
		expect(screen.queryByRole('group', { name: 'Joint 0' })).not.toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Zero' })).not.toBeInTheDocument()
	})

	describe('a failed move', () => {
		beforeEach(() => {
			stubMotion('fail')
		})

		it('badges the joint as failed at its target', async () => {
			renderSubject()

			await tapAndSend('+5°, Joint 1')

			expect({
				text: jointBadge(1).textContent.trim(),
				isFailed: jointBadge(1).classList.contains('bg-danger-light'),
			}).toEqual({ text: '25.00°', isFailed: true })
		})

		it('says the move failed in the status line', async () => {
			renderSubject()

			await tapAndSend('+5°, Joint 1')

			expect(screen.getByTestId('status-line')).toHaveTextContent('Move failed')
		})

		it('lists the error', async () => {
			renderSubject()

			await tapAndSend('+5°, Joint 1')

			expect(screen.getByRole('button', { name: ERROR_INDICATOR_NAME })).toBeInTheDocument()
		})
	})

	it('badges the joint as sent when the move succeeds', async () => {
		stubMotion('succeed')
		renderSubject()

		await tapAndSend('+5°, Joint 1')

		expect(jointBadge(1)).toHaveClass('bg-success-light')
	})
})
