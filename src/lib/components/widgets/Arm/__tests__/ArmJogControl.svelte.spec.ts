import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { armApi, ArmClient, MotionClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { expectHeldBack } from '#lib/components/__tests__/fixtures/expect-held-back.js'
import { flush } from '#lib/components/__tests__/fixtures/fake-timers.js'
import {
	mutationCalls,
	resourceStatus,
	stageQuery,
	stageResourceStatuses,
	stubClient,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { DEFAULT_JOG_QUEUE_TIMING } from '#lib/components/useJogQueue.svelte.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../ArmJogControl.svelte'
import Stop from '../StopWidget.svelte'
import { stepper } from './fixtures/jog-locators'
import {
	stageFailedWorldPose,
	stageFrameSystem,
	stageWorldPose,
} from './fixtures/stage-robot-frames'

const moves: PendingCall<Parameters<MotionClient['move']>, boolean>[] = []

const commands: Parameters<MotionClient['doCommand']>[] = []

const behavior: { move: CallBehavior } = { move: 'hold' }

const HOLD_DELAY_MS = DEFAULT_JOG_QUEUE_TIMING.holdRepeatDelayMs

const REPEAT_INTERVAL_MS = DEFAULT_JOG_QUEUE_TIMING.holdRepeatIntervalMs

const SEND_DEBOUNCE_MS = DEFAULT_JOG_QUEUE_TIMING.sendDebounceMs

const startPose: JogPoseData = { x: 300, y: 150, z: 420, oX: 0, oY: 0, oZ: 1, theta: 0 }

const gripperDownPose: JogPoseData = { ...startPose, oZ: -1 }

const ANGLE_DIGITS = 6

let user: ReturnType<typeof userEvent.setup>

interface JogPoseData {
	x: number
	y: number
	z: number
	oX: number
	oY: number
	oZ: number
	theta: number
}

interface PendingCall<TArgs extends unknown[], TResult> {
	args: TArgs
	signal: AbortSignal | undefined
	resolve: (value: TResult) => void
	reject: (error: Error) => void
}

type CallBehavior = 'hold' | 'reject' | 'resolve'

function sendCall<TArgs extends unknown[], TResult>(
	calls: PendingCall<TArgs, TResult>[],
	args: TArgs,
	signal: AbortSignal | undefined,
	value: TResult,
	how: CallBehavior
): Promise<TResult> {
	return new Promise((resolve, reject) => {
		calls.push({ args, signal, resolve, reject })
		signal?.addEventListener('abort', () => {
			reject(new Error('aborted'))
		})

		if (how === 'resolve') resolve(value)
		if (how === 'reject') reject(new Error('the call failed'))
	})
}

function stubMotion() {
	stubClient(MotionClient, {
		move: (...args: Parameters<MotionClient['move']>) =>
			sendCall(moves, args, args[5]?.signal, true, behavior.move),
		doCommand: (...args: Parameters<MotionClient['doCommand']>) => {
			commands.push(args)
			return Promise.resolve(null)
		},
	})
}

function motionService(name: string) {
	return resourceStatus({ name, subtype: 'motion', type: 'service' })
}

function renderSubject() {
	return render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-arm' } },
	})
}

function destinationOf(call: PendingCall<Parameters<MotionClient['move']>, boolean> | undefined) {
	const pose = call?.args[0].pose
	if (pose === undefined) throw new Error('The move carried no destination pose')
	return pose
}

async function resolvePending<TArgs extends unknown[]>(calls: PendingCall<TArgs, boolean>[]) {
	for (const call of calls) call.resolve(true)
	await flush()
}

function jogRow(label: string) {
	const worldReadout = screen.queryByRole('group', { name: 'Position in world (mm)' })
	const row = screen
		.getAllByRole('group', { name: label })
		.find((group) => worldReadout?.contains(group) !== true)

	if (row === undefined) throw new Error(`No jog row named ${label}`)
	return row
}

function rowBadge(label: string) {
	return within(jogRow(label)).getByTestId('jog-move')
}

function stageManualMode(isManualMode: boolean) {
	stageQuery(ArmClient, 'getProperties', {
		data: new armApi.GetPropertiesResponse({ supportManualMode: true }),
	})

	stageQuery(ArmClient, 'getManualMode', { data: isManualMode })
}

async function holdThreeSteps() {
	stepper('+10 mm, Z').focus()
	await user.keyboard('[Space>]')
	await vi.advanceTimersByTimeAsync(HOLD_DELAY_MS + 2 * REPEAT_INTERVAL_MS)
}

function rowsWithDots() {
	return ['X', 'Y', 'Z'].filter(
		(label) =>
			within(jogRow(label)).queryByTestId('jog-move')?.querySelector('.progress-dots') != null
	)
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('ArmJogControl', () => {
	beforeEach(() => {
		vi.useFakeTimers()
		user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
		stageResourceStatuses([motionService('motion-1')])
		stageQuery(ArmClient, 'getProperties', {
			data: new armApi.GetPropertiesResponse({ supportManualMode: false }),
		})

		stageQuery(ArmClient, 'isMoving', { data: false })
		stageFrameSystem(['test-arm'])
		stageWorldPose(startPose)
		moves.length = 0
		commands.length = 0
		behavior.move = 'hold'
		stubMotion()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('sends one move to the start z plus 10 on a World Z+ click off builtin', async () => {
		renderSubject()

		await user.click(stepper('+10 mm, Z'))
		await vi.waitFor(() => {
			expect(moves).toHaveLength(1)
		})

		await resolvePending(moves)

		expect(moves, 'a click is one step, so no second move follows').toHaveLength(1)
		expect(destinationOf(moves[0]).z).toBe(430)
		expect(commands).toEqual([])
	})

	it('sends one move with the total of quick clicks', async () => {
		renderSubject()

		await user.click(stepper('+10 mm, Z'))
		await user.click(stepper('+10 mm, Z'))
		await vi.advanceTimersByTimeAsync(SEND_DEBOUNCE_MS)

		expect(moves.map((call) => destinationOf(call).z)).toEqual([440])
	})

	describe('a held stepper', () => {
		it('badges the row with the queued target', async () => {
			renderSubject()

			await holdThreeSteps()

			expect(rowBadge('Z')).toMatchTextContent('450.00 mm')
		})

		it('sends no move while it stays held', async () => {
			renderSubject()

			await holdThreeSteps()

			expect(moves).toEqual([])
		})

		it('sends one move with the held total once released', async () => {
			renderSubject()

			await holdThreeSteps()
			await user.keyboard('[/Space]')
			await vi.advanceTimersByTimeAsync(SEND_DEBOUNCE_MS)

			expect(moves.map((call) => destinationOf(call).z)).toEqual([450])
		})

		it('sends no arm stop on release', async () => {
			renderSubject()

			await holdThreeSteps()
			await user.keyboard('[/Space]')
			await vi.advanceTimersByTimeAsync(SEND_DEBOUNCE_MS)

			expect(mutationCalls()).toEqual([])
		})
	})

	it('reads the target in the status line while the move runs', async () => {
		renderSubject()

		await user.click(stepper('−10 mm, X'))

		await vi.waitFor(() => {
			expect(screen.getByTestId('status-line')).toHaveTextContent('Moving X to 290.00 mm')
		})
	})

	it('sends one move and no plan doCommand on builtin', async () => {
		stageResourceStatuses([motionService('builtin'), motionService('motion-1')])
		renderSubject()

		await user.click(stepper('+10 mm, Z'))
		await vi.advanceTimersByTimeAsync(SEND_DEBOUNCE_MS)

		expect([moves.length, commands]).toEqual([1, []])
	})

	it('drops a queued jog when the arm Stop widget is pressed', async () => {
		render(InWidgetsProvider, {
			props: {
				component: [Subject, Stop],
				props: { partID: 'test-part', resourceName: 'test-arm' },
			},
		})

		await user.click(stepper('+10 mm, Z'))

		await user.click(screen.getByRole('button', { name: /^stop$/iu }))
		await vi.advanceTimersByTimeAsync(SEND_DEBOUNCE_MS)

		expect(moves).toEqual([])
	})

	it('sends no stop on a release before the hold delay', async () => {
		renderSubject()

		await user.click(stepper('+10 mm, Z'))
		await resolvePending(moves)

		expect(mutationCalls()).toEqual([])
	})

	it('lowers the goal world z on End effector Z+ with the gripper pointing down', async () => {
		stageWorldPose(gripperDownPose)
		renderSubject()

		await user.click(screen.getByRole('radio', { name: 'End effector' }))
		await user.click(stepper('+10 mm, Z'))
		await vi.waitFor(() => {
			expect(moves).toHaveLength(1)
		})

		expect(destinationOf(moves[0]).z, 'a world step would raise z to 430').toBeCloseTo(410, 6)
	})

	it('marks every stepper aria-disabled while manual mode is on', async () => {
		stageManualMode(true)
		renderSubject()
		await user.click(screen.getByRole('button', { name: /^Orientation/u }))

		const steppers = screen.getAllByRole('button', { name: /, (X|Y|Z|Roll|Pitch|Yaw)$/u })
		expect(steppers).toHaveLength(6 * 2)
		expect(steppers.filter((button) => button.getAttribute('aria-disabled') !== 'true')).toEqual([])
	})

	it('describes each stepper with the exit manual mode hint while manual mode is on', () => {
		stageManualMode(true)
		renderSubject()

		expect(stepper('+10 mm, Z')).toHaveAccessibleDescription(
			expect.stringContaining('Exit manual mode to move')
		)
	})

	it('shows progress dots in the held row alone while its step runs', async () => {
		renderSubject()

		await user.click(stepper('+10 mm, Z'))
		await vi.waitFor(() => {
			expect(moves).toHaveLength(1)
		})

		expect(rowsWithDots()).toEqual(['Z'])
	})

	it('holds back the other rows while a step runs', async () => {
		renderSubject()

		await user.click(stepper('+10 mm, Z'))
		await vi.waitFor(() => {
			expect(moves).toHaveLength(1)
		})

		expect(stepper('+10 mm, X')).toHaveAttribute('aria-disabled', 'true')
	})

	it('leaves the steppers enabled when the arm does not support manual mode', () => {
		stageQuery(ArmClient, 'getProperties', {
			data: new armApi.GetPropertiesResponse({ supportManualMode: false }),
		})

		stageQuery(ArmClient, 'getManualMode', { data: true })
		renderSubject()

		expect(stepper('+10 mm, Z')).not.toHaveAttribute('aria-disabled')
	})

	it('shows the no motion service text and no stepper without a motion service', () => {
		stageResourceStatuses([])
		renderSubject()

		expect(
			screen.getByText('Jogging needs a motion service that can move this arm.')
		).toBeInTheDocument()

		expect(screen.queryAllByRole('button', { name: /mm, [XYZ]$/u })).toEqual([])
	})

	it('shows the no motion service text when the motion service cannot plan for the arm', () => {
		stageFrameSystem(['some-other-arm'])
		renderSubject()

		expect(
			screen.getByText('Jogging needs a motion service that can move this arm.')
		).toBeInTheDocument()

		expect(screen.queryAllByRole('button', { name: /mm, [XYZ]$/u })).toEqual([])
	})

	it('sends nothing on a press before the pose has loaded', async () => {
		stageWorldPose(undefined)
		renderSubject()

		await user.click(stepper('+10 mm, Z'))
		await flush()

		expect(moves).toEqual([])
	})

	it('draws the Jog heading', () => {
		renderSubject()

		expect(screen.getByRole('heading', { name: 'Jog' })).toBeInTheDocument()
	})

	it('offers the position, orientation and straight-line steps in the Steps folder', async () => {
		renderSubject()

		await user.click(screen.getByRole('button', { name: /^Steps/u }))

		expect([
			screen.queryByRole('spinbutton', { name: 'Position step' }) !== null,
			screen.queryByRole('spinbutton', { name: 'Orientation step' }) !== null,
			screen.queryByRole('checkbox', { name: 'Move in a straight line' }) !== null,
			screen.queryByRole('spinbutton', { name: 'Joint step' }) !== null,
		]).toEqual([true, true, true, false])
	})

	it.each([
		{ row: 'Roll', axis: 'x', orientation: [0, -0.0871557427, 0.9961946981, 90] },
		{ row: 'Pitch', axis: 'y', orientation: [0.0871557427, 0, 0.9961946981, 0] },
		{ row: 'Yaw', axis: 'z', orientation: [0, 0, 1, 5] },
	])('turns the $row row about the $axis axis by 5 degrees', async ({ row, orientation }) => {
		renderSubject()
		await user.click(screen.getByRole('button', { name: /^Orientation/u }))

		await user.click(stepper(`+5°, ${row}`))
		await vi.waitFor(() => {
			expect(moves).toHaveLength(1)
		})

		const { oX, oY, oZ, theta } = destinationOf(moves[0])
		expect([oX, oY, oZ, theta]).toEqual(
			orientation.map((value) => expect.closeTo(value, ANGLE_DIGITS))
		)
	})

	it('reads the Roll target in the status line while an orientation move runs', async () => {
		renderSubject()
		await user.click(screen.getByRole('button', { name: /^Orientation/u }))

		await user.click(stepper('+5°, Roll'))

		await vi.waitFor(() => {
			expect(screen.getByTestId('status-line')).toHaveTextContent('Moving Roll to 5.00°')
		})
	})

	it('says on its own row that a jog was not sent when another axis moved first', async () => {
		renderSubject()

		await user.click(stepper('+10 mm, X'))
		await user.click(stepper('+10 mm, Y'))
		await vi.advanceTimersByTimeAsync(SEND_DEBOUNCE_MS)

		const droppedRow = within(jogRow('Y'))
		expect(droppedRow.getByTestId('jog-notice')).toHaveTextContent(
			'Not sent. The arm was already moving.'
		)

		expect(droppedRow.queryByTestId('jog-move')).not.toBeInTheDocument()
		expect(rowBadge('X')).toHaveClass('readout-pending')
		expect(screen.getByTestId('status-line')).toMatchTextContent(/^Moving X to/u)
	})

	describe('a failed move', () => {
		beforeEach(() => {
			behavior.move = 'reject'
		})

		it('says so in the status line', async () => {
			renderSubject()

			await user.click(stepper('+10 mm, X'))

			await vi.waitFor(() => {
				expect(screen.getByTestId('status-line')).toHaveTextContent('Move failed')
				expect(screen.getByTestId('status-line')).toHaveClass('text-danger-dark')
			})

			await user.click(stepper('+10 mm, X'))

			expect(screen.getByTestId('status-line')).not.toHaveClass('text-danger-dark')
		})

		it('badges the row as failed at its target', async () => {
			renderSubject()

			await user.click(stepper('+10 mm, X'))
			await vi.advanceTimersByTimeAsync(SEND_DEBOUNCE_MS)

			expect({
				text: rowBadge('X').textContent.trim(),
				isFailed: rowBadge('X').classList.contains('readout-danger'),
			}).toEqual({ text: '310.00 mm', isFailed: true })
		})
	})

	it('drops a queued jog when manual mode turns on', async () => {
		stageManualMode(false)
		renderSubject()
		await user.click(stepper('+10 mm, Z'))

		stageManualMode(true)
		await flush()
		await vi.advanceTimersByTimeAsync(SEND_DEBOUNCE_MS)

		expect(moves).toEqual([])
	})

	describe('after a pose read fails', () => {
		it('holds a stepper back with the reason, and sends nothing', async () => {
			stageFailedWorldPose(startPose)
			renderSubject()

			await user.click(stepper('+10 mm, Z'))
			await vi.advanceTimersByTimeAsync(SEND_DEBOUNCE_MS)

			expectHeldBack(stepper('+10 mm, Z'), "Can't read the arm's position.")
			expect(moves).toEqual([])
		})

		it('fails a jog that was already queued, and sends nothing', async () => {
			renderSubject()
			await user.click(stepper('+10 mm, Z'))

			stageFailedWorldPose(startPose)
			await vi.advanceTimersByTimeAsync(SEND_DEBOUNCE_MS)

			expect(screen.getByTestId('status-line')).toHaveTextContent('Move failed')
			expect(moves).toEqual([])
		})
	})

	it('sends nothing after the control unmounts with a jog queued', async () => {
		const { unmount } = renderSubject()
		await user.click(stepper('+10 mm, Z'))

		unmount()
		await vi.advanceTimersByTimeAsync(SEND_DEBOUNCE_MS)

		expect(moves).toEqual([])
	})

	it('keeps the badge on the moving row when a press on another row is refused', async () => {
		renderSubject()
		await user.click(stepper('+10 mm, Z'))
		await vi.waitFor(() => {
			expect(moves).toHaveLength(1)
		})

		await user.click(stepper('+10 mm, X'))
		await vi.advanceTimersByTimeAsync(SEND_DEBOUNCE_MS)

		expect([moves.length, rowsWithDots()]).toEqual([1, ['Z']])
	})

	it('reads the live world position in the Position in world readout on End effector', async () => {
		renderSubject()

		await user.click(screen.getByRole('radio', { name: 'End effector' }))

		const readout = within(screen.getByRole('group', { name: 'Position in world (mm)' }))
		expect(
			['X', 'Y', 'Z'].map((axis) => readout.getByRole('group', { name: axis }).textContent.trim())
		).toEqual(['300.00', '150.00', '420.00'])
	})

	it('badges an end-effector step with the travel it ends at', async () => {
		renderSubject()
		await user.click(screen.getByRole('radio', { name: 'End effector' }))
		await user.click(stepper('+10 mm, Z'))
		await vi.waitFor(() => {
			expect(moves).toHaveLength(1)
		})

		expect(rowBadge('Z')).toMatchTextContent('10.00 mm')
	})

	it('returns to the World position rows when the frame toggles back from End effector', async () => {
		renderSubject()
		await user.click(screen.getByRole('radio', { name: 'End effector' }))

		await user.click(screen.getByRole('radio', { name: 'World' }))

		expect([
			screen.queryByRole('group', { name: 'World position' }) !== null,
			screen.queryByRole('group', { name: 'Position in world (mm)' }) !== null,
		]).toEqual([true, false])
	})

	it('sends the position step typed into the Steps folder', async () => {
		renderSubject()
		await user.click(screen.getByRole('button', { name: /^Steps/u }))
		const field = screen.getByRole('spinbutton', { name: 'Position step' })
		await user.clear(field)
		await user.type(field, '20')
		await user.tab()

		await user.click(stepper('+20 mm, Z'))
		await vi.waitFor(() => {
			expect(moves).toHaveLength(1)
		})

		expect(destinationOf(moves[0]).z).toBe(440)
	})

	it('sends a linear constraint with the move by default', async () => {
		renderSubject()

		await user.click(stepper('+10 mm, Z'))
		await vi.waitFor(() => {
			expect(moves).toHaveLength(1)
		})

		expect(moves[0]?.args[3]?.linearConstraint).toHaveLength(1)
	})

	it('sends no constraints once Move in a straight line is unchecked', async () => {
		renderSubject()
		await user.click(screen.getByRole('button', { name: /^Steps/u }))
		await user.click(screen.getByRole('checkbox', { name: 'Move in a straight line' }))

		await user.click(stepper('+10 mm, Z'))
		await vi.waitFor(() => {
			expect(moves).toHaveLength(1)
		})

		expect(moves[0]?.args[3]).toBeUndefined()
	})

	it('draws the error indicator when a query fails', () => {
		stageQuery(ArmClient, 'getProperties', { error: new Error('properties failed') })
		renderSubject()

		expect(screen.getByRole('button', { name: 'Jog: 1 error, show details' })).toBeInTheDocument()
	})
})
