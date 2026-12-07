import { flush } from '#lib/components/__tests__/fixtures/fake-timers.js'
import { createInFlightGuard } from '#lib/components/in-flight-guard.svelte.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
	type LookaheadDriver,
	type RunWhileHeldDriver,
	type SteppingDriver,
	useSegmentedHold,
} from '../useSegmentedHold.svelte'

const HOLD_DELAY_MS = 400

const ONE_SEGMENT_PER_EXECUTE = 1

const TWO_SEGMENTS_PER_EXECUTE = 2

interface Deferred<TValue> {
	promise: Promise<TValue>
	resolve: (value: TValue) => void
	reject: (reason: unknown) => void
}

interface RecordedCall<TValue> {
	signal: AbortSignal
	result: Deferred<TValue>
}

interface Plan {
	stepNumber: number
	segments?: readonly Plan[]
}

function deferred<TValue>(): Deferred<TValue> {
	let resolve: (value: TValue) => void = () => {}
	let reject: (reason: unknown) => void = () => {}
	const promise = new Promise<TValue>((onResolve, onReject) => {
		resolve = onResolve
		reject = onReject
	})

	return { promise, resolve, reject }
}

function passHoldDelay() {
	return vi.advanceTimersByTimeAsync(HOLD_DELAY_MS)
}

function joinTestPlans(segments: readonly Plan[]): Plan {
	if (segments.length === 1) {
		return segments[0]
	}

	return { stepNumber: segments[0].stepNumber, segments }
}

function createSteppingDriver() {
	const steps: (RecordedCall<void> & { stepNumber: number })[] = []
	const driver: SteppingDriver = {
		kind: 'stepping',
		moveStep: (stepNumber, signal) => {
			const result = deferred<void>()
			steps.push({ stepNumber, signal, result })
			return result.promise
		},
	}

	return { driver, steps }
}

function createLookaheadDriver() {
	const plans: (RecordedCall<Plan> & { stepNumber: number; previous: Plan | undefined })[] = []
	const executions: (RecordedCall<void> & { plan: Plan })[] = []
	const state = { isCurrent: true, stalePlans: new Set<Plan>() }
	const driver: LookaheadDriver<Plan> = {
		kind: 'lookahead',
		joinPlans: joinTestPlans,
		planStep: (stepNumber, previous, signal) => {
			const result = deferred<Plan>()
			plans.push({ stepNumber, previous, signal, result })
			return result.promise
		},
		executePlan: (plan, signal) => {
			const result = deferred<void>()
			executions.push({ plan, signal, result })
			return result.promise
		},
		isPlanCurrent: (plan) => state.isCurrent && !state.stalePlans.has(plan),
	}

	return { driver, plans, executions, state }
}

function createRunWhileHeldDriver() {
	const runs: RecordedCall<void>[] = []
	const driver: RunWhileHeldDriver = {
		kind: 'run-while-held',
		run: (signal) => {
			const result = deferred<void>()
			runs.push({ signal, result })
			return result.promise
		},
	}

	return { driver, runs }
}

function setup(
	segmentsPerExecute: number,
	stop = vi.fn((): Promise<unknown> => Promise.resolve())
) {
	const guard = createInFlightGuard()
	const hold = useSegmentedHold({ guard, stop, holdDelayMs: HOLD_DELAY_MS, segmentsPerExecute })
	return { guard, stop, hold }
}

async function startTwoSegmentHold() {
	const subject = setup(TWO_SEGMENTS_PER_EXECUTE)
	const lookahead = createLookaheadDriver()
	subject.hold.press(lookahead.driver)
	const first = { stepNumber: 1 }
	const second = { stepNumber: 2 }
	lookahead.plans[0].result.resolve(first)
	await flush()
	lookahead.plans[1].result.resolve(second)
	await flush()
	return { ...subject, ...lookahead, first, second }
}

async function holdWithQueuedPlan() {
	const subject = setup(ONE_SEGMENT_PER_EXECUTE)
	const lookahead = createLookaheadDriver()
	subject.hold.press(lookahead.driver)
	lookahead.plans[0].result.resolve({ stepNumber: 1 })
	await flush()
	lookahead.plans[1].result.resolve({ stepNumber: 2 })
	await flush()
	return { ...subject, ...lookahead }
}

describe('useSegmentedHold', () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('release mid-segment after the hold delay calls stop once, even while a segment is in flight', async () => {
		const { stop, hold, guard } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, steps } = createSteppingDriver()

		hold.press(driver)
		vi.advanceTimersByTime(HOLD_DELAY_MS)
		hold.release()
		hold.release()

		expect(steps[0].signal.aborted, 'the segment in flight is aborted').toBe(true)
		expect(stop).toHaveBeenCalledTimes(1)
		expect(guard.isBusy, 'the group stays busy until the aborted call settles').toBe(true)

		steps[0].result.reject(new Error('stopped before reaching target'))
		await flush()

		expect(stop, 'settling the aborted call sends no second stop').toHaveBeenCalledTimes(1)
		expect(steps, 'nothing goes out after the release').toHaveLength(1)
		expect(hold.phase).toBe('idle')
		expect(guard.isBusy).toBe(false)
	})

	it('release after the delay drops the queued plan during a lookahead segment', async () => {
		const { hold, executions } = await holdWithQueuedPlan()
		expect(hold.phase).toBe('moving-next-planned')

		vi.advanceTimersByTime(HOLD_DELAY_MS)
		hold.release()
		executions[0].result.reject(new Error('stopped before reaching target'))
		await flush()

		expect(executions, 'the queued plan never goes out').toHaveLength(1)
		expect(hold.failure).toBeUndefined()
		expect(hold.phase).toBe('idle')
	})

	it('release after the delay moves the phase back to moving at once', async () => {
		const { hold } = await holdWithQueuedPlan()

		vi.advanceTimersByTime(HOLD_DELAY_MS)
		hold.release()

		expect(hold.phase).toBe('moving')
	})

	it('release after the delay calls stop once during a lookahead segment', async () => {
		const { stop, hold, executions } = await holdWithQueuedPlan()

		vi.advanceTimersByTime(HOLD_DELAY_MS)
		hold.release()

		expect(executions[0].signal.aborted).toBe(true)
		expect(stop).toHaveBeenCalledTimes(1)
	})

	it('a release one millisecond before the hold delay is still a click', async () => {
		const { stop, hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, steps } = createSteppingDriver()

		hold.press(driver)
		vi.advanceTimersByTime(HOLD_DELAY_MS - 1)
		hold.release()

		expect(steps[0].signal.aborted, 'a click lets the step finish').toBe(false)
		expect(stop).not.toHaveBeenCalled()
	})

	it('a click completes one step and calls no stop', async () => {
		const { stop, hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, steps } = createSteppingDriver()

		hold.press(driver)
		hold.release()

		expect(steps[0].signal.aborted, 'a click lets the step finish').toBe(false)
		steps[0].result.resolve()
		await flush()

		expect(steps).toHaveLength(1)
		expect(stop).not.toHaveBeenCalled()
		expect(hold.phase).toBe('idle')
	})

	it('steps again only after the previous step resolves while held', async () => {
		const { hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, steps } = createSteppingDriver()

		hold.press(driver)
		await passHoldDelay()
		await flush()
		expect(steps, 'step 2 waits for step 1').toHaveLength(1)

		steps[0].result.resolve()
		await flush()

		expect(steps.map((step) => step.stepNumber)).toEqual([1, 2])
		expect(hold.phase).toBe('moving')
	})

	it('a click whose step resolves before the hold delay moves one step', async () => {
		const { stop, hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, steps } = createSteppingDriver()
		hold.press(driver)

		steps[0].result.resolve()
		await flush()
		hold.release()
		await flush()

		expect(steps, 'a fast arm finishing inside the click is not a hold').toHaveLength(1)
		expect(stop).not.toHaveBeenCalled()
		expect(hold.phase).toBe('idle')
	})

	it('a press still down at the hold delay steps again', async () => {
		const { hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, steps } = createSteppingDriver()
		hold.press(driver)
		steps[0].result.resolve()
		await flush()

		await passHoldDelay()

		expect(steps.map((step) => step.stepNumber)).toEqual([1, 2])
	})

	it('a click whose segment executes before the hold delay sends one execute', async () => {
		const { stop, hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, plans, executions } = createLookaheadDriver()
		hold.press(driver)
		plans[0].result.resolve({ stepNumber: 1 })
		await flush()
		plans[1].result.resolve({ stepNumber: 2 })
		await flush()

		executions[0].result.resolve()
		await flush()
		hold.release()
		await flush()

		expect(executions, 'the planned next segment is never sent').toHaveLength(1)
		expect(stop).not.toHaveBeenCalled()
		expect(hold.phase).toBe('idle')
	})

	it('a release between segments, with only the next plan pending, ends the loop with no stop call', async () => {
		const { stop, hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, plans, executions } = createLookaheadDriver()
		hold.press(driver)
		plans[0].result.resolve({ stepNumber: 1 })
		await flush()
		executions[0].result.resolve()
		await flush()
		vi.advanceTimersByTime(HOLD_DELAY_MS)

		hold.release()

		expect(plans[1].signal.aborted, 'the pending plan is abandoned').toBe(true)
		plans[1].result.reject(new Error('aborted'))
		await flush()
		expect(stop, 'the arm is already at rest').not.toHaveBeenCalled()
		expect(executions).toHaveLength(1)
		expect(hold.failure).toBeUndefined()
		expect(hold.phase).toBe('idle')
	})

	it('a press while the guard is busy sends nothing then or later', async () => {
		const { guard, stop, hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const other = deferred<void>()
		const otherOutcome = guard.run(() => other.promise)
		const { driver, steps } = createSteppingDriver()

		const accepted = hold.press(driver)

		expect(accepted).toBe(false)
		expect(hold.phase).toBe('idle')
		other.resolve()
		await otherOutcome
		await flush()
		vi.advanceTimersByTime(HOLD_DELAY_MS)
		hold.release()
		expect(steps, 'a dropped press never fires once the group frees').toHaveLength(0)
		expect(stop).not.toHaveBeenCalled()
	})

	it('lookahead plans the next segment from the running one', async () => {
		const { hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, plans, executions } = createLookaheadDriver()

		hold.press(driver)
		const first = { stepNumber: 1 }
		plans[0].result.resolve(first)
		await flush()

		expect(executions[0].plan).toBe(first)
		expect(plans[1].stepNumber).toBe(2)
		expect(plans[1].previous, 'the next plan starts where the running one ends').toBe(first)
		expect(hold.phase).toBe('moving')
	})

	it('lookahead holds the queued plan until the running segment resolves', async () => {
		const { hold, plans, executions } = await holdWithQueuedPlan()

		expect(hold.phase).toBe('moving-next-planned')
		expect(plans).toHaveLength(2)
		expect(executions, 'the queued plan waits for the running segment').toHaveLength(1)
	})

	it('lookahead executes the queued plan after the running segment resolves', async () => {
		const { hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, plans, executions } = createLookaheadDriver()
		hold.press(driver)
		await passHoldDelay()
		plans[0].result.resolve({ stepNumber: 1 })
		await flush()
		const second = { stepNumber: 2 }
		plans[1].result.resolve(second)
		await flush()

		executions[0].result.resolve()
		await flush()

		expect(executions[1].plan).toBe(second)
		expect(hold.phase).toBe('moving')
		expect(plans[2].previous).toBe(second)
	})

	it('lookahead drops a stale plan and ends at rest with no stop', async () => {
		const { stop, hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, plans, executions, state } = createLookaheadDriver()
		hold.press(driver)
		await passHoldDelay()
		plans[0].result.resolve({ stepNumber: 1 })
		await flush()
		plans[1].result.resolve({ stepNumber: 2 })
		await flush()

		state.isCurrent = false
		executions[0].result.resolve()
		await flush()

		expect(executions, 'a stale plan is never sent').toHaveLength(1)
		expect(stop).not.toHaveBeenCalled()
		expect(hold.phase).toBe('idle')
	})

	it('lookahead drops the queued plan after a click', async () => {
		const { stop, hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, plans, executions } = createLookaheadDriver()
		hold.press(driver)
		plans[0].result.resolve({ stepNumber: 1 })
		await flush()
		plans[1].result.resolve({ stepNumber: 2 })
		await flush()

		hold.release()
		executions[0].result.resolve()
		await flush()

		expect(executions).toHaveLength(1)
		expect(stop).not.toHaveBeenCalled()
		expect(hold.phase).toBe('idle')
	})

	it('a planning failure ends after the current step with failure set and no stop', async () => {
		const { stop, hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, plans, executions } = createLookaheadDriver()
		hold.press(driver)
		await passHoldDelay()
		plans[0].result.resolve({ stepNumber: 1 })
		await flush()

		plans[1].result.reject(new Error('cannot plan'))
		await flush()

		expect(hold.failure, 'the running step finishes first').toBeUndefined()
		expect(executions[0].signal.aborted).toBe(false)

		executions[0].result.resolve()
		await flush()

		expect(hold.failure?.message).toBe('cannot plan')
		expect(executions).toHaveLength(1)
		expect(stop).not.toHaveBeenCalled()
		expect(hold.phase).toBe('idle')
	})

	it('a rejection after your own release is the normal end, not a failure', async () => {
		const { hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, steps } = createSteppingDriver()
		hold.press(driver)
		vi.advanceTimersByTime(HOLD_DELAY_MS)

		hold.release()
		steps[0].result.reject(new Error('stopped before reaching target'))
		await flush()

		expect(hold.failure).toBeUndefined()
	})

	it('any other rejection sets failure and ends the hold', async () => {
		const { stop, hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, steps } = createSteppingDriver()
		hold.press(driver)

		steps[0].result.reject(new Error('out of reach'))
		await flush()

		expect(hold.failure?.message).toBe('out of reach')
		expect(steps).toHaveLength(1)
		expect(stop).not.toHaveBeenCalled()
		expect(hold.phase).toBe('idle')
	})

	it('a new press clears failure', async () => {
		const { hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, steps } = createSteppingDriver()
		hold.press(driver)
		steps[0].result.reject(new Error('out of reach'))
		await flush()

		hold.press(driver)

		expect(hold.failure).toBeUndefined()
	})

	it('a run-while-held click calls stop', () => {
		const { stop, hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, runs } = createRunWhileHeldDriver()

		hold.press(driver)
		hold.release()

		expect(runs[0].signal.aborted).toBe(true)
		expect(stop).toHaveBeenCalledTimes(1)
	})

	it('a run-while-held call that resolves ends the hold with no stop', async () => {
		const { stop, hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, runs } = createRunWhileHeldDriver()
		hold.press(driver)

		runs[0].result.resolve()
		await flush()
		hold.release()

		expect(stop).not.toHaveBeenCalled()
		expect(hold.phase).toBe('idle')
	})

	it('cancel aborts the call in flight and calls no stop', async () => {
		const { stop, hold, guard } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, steps } = createSteppingDriver()
		hold.press(driver)
		vi.advanceTimersByTime(HOLD_DELAY_MS)

		hold.cancel()
		hold.release()

		expect(steps[0].signal.aborted).toBe(true)
		steps[0].result.reject(new Error('stopped before reaching target'))
		await flush()

		expect(stop).not.toHaveBeenCalled()
		expect(hold.failure).toBeUndefined()
		expect(steps).toHaveLength(1)
		expect(hold.phase).toBe('idle')
		expect(guard.isBusy).toBe(false)
	})

	it('at two segments per execute, the first execute receives the joined plan of segments 1 and 2', async () => {
		const { plans, executions, first, second } = await startTwoSegmentHold()

		expect(plans[1].stepNumber).toBe(2)
		expect(plans[1].previous, 'segment 2 chains from segment 1').toBe(first)
		expect(executions).toHaveLength(1)
		expect(executions[0].plan.segments).toEqual([first, second])
	})

	it('at two segments per execute, the lookahead plans segments 3 and 4 from segment 2', async () => {
		const { hold, plans, executions, second } = await startTwoSegmentHold()
		await passHoldDelay()
		const third = { stepNumber: 3 }
		const fourth = { stepNumber: 4 }

		plans[2].result.resolve(third)
		await flush()
		plans[3].result.resolve(fourth)
		await flush()
		executions[0].result.resolve()
		await flush()

		expect(plans[2].stepNumber).toBe(3)
		expect(
			plans[2].previous,
			'the next group starts from the last segment, not the joined plan'
		).toBe(second)

		expect(plans[3].stepNumber).toBe(4)
		expect(plans[3].previous).toBe(third)
		expect(executions[1].plan.segments).toEqual([third, fourth])
		expect(hold.phase).toBe('moving')
	})

	it('at two segments per execute, a planning failure on segment 4 drops the group and sets failure after the current execute', async () => {
		const { hold, stop, plans, executions } = await startTwoSegmentHold()
		await passHoldDelay()
		plans[2].result.resolve({ stepNumber: 3 })
		await flush()

		plans[3].result.reject(new Error('cannot plan segment 4'))
		await flush()

		expect(hold.failure, 'the running execute finishes first').toBeUndefined()
		expect(executions[0].signal.aborted).toBe(false)

		executions[0].result.resolve()
		await flush()

		expect(hold.failure?.message).toBe('cannot plan segment 4')
		expect(executions, 'segment 3 alone is never sent').toHaveLength(1)
		expect(stop).not.toHaveBeenCalled()
		expect(hold.phase).toBe('idle')
	})

	it('an executePlan rejection sets failure and ends the hold', async () => {
		const { stop, hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, plans, executions } = createLookaheadDriver()
		hold.press(driver)
		plans[0].result.resolve({ stepNumber: 1 })
		await flush()

		executions[0].result.reject(new Error('execute refused'))
		await flush()

		expect(hold.failure?.message).toBe('execute refused')
		expect(stop).not.toHaveBeenCalled()
		expect(hold.phase).toBe('idle')
	})

	it('a first-plan rejection sets failure and ends the hold', async () => {
		const { hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, plans, executions } = createLookaheadDriver()
		hold.press(driver)

		plans[0].result.reject(new Error('cannot plan the first segment'))
		await flush()

		expect(hold.failure?.message).toBe('cannot plan the first segment')
		expect(executions).toHaveLength(0)
		expect(hold.phase).toBe('idle')
	})

	it('a rejection that is not an Error is wrapped into an Error', async () => {
		const { hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, steps } = createSteppingDriver()
		hold.press(driver)

		steps[0].result.reject('out of reach as text')
		await flush()

		expect(hold.failure).toBeInstanceOf(Error)
		expect(hold.failure?.message).toContain('out of reach as text')
	})

	it('a run-while-held rejection sets failure', async () => {
		const { hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, runs } = createRunWhileHeldDriver()
		hold.press(driver)

		runs[0].result.reject(new Error('home failed'))
		await flush()

		expect(hold.failure?.message).toBe('home failed')
		expect(hold.phase).toBe('idle')
	})

	it.each([
		{
			how: 'rejects',
			stopFn: () => vi.fn((): Promise<unknown> => Promise.reject(new Error('stop refused'))),
		},
		{
			how: 'throws',
			stopFn: () =>
				vi.fn((): Promise<unknown> => {
					throw new Error('stop refused')
				}),
		},
	])('swallows a stop that $how', async ({ stopFn }) => {
		const stop = stopFn()
		const { hold } = setup(ONE_SEGMENT_PER_EXECUTE, stop)
		const { driver, steps } = createSteppingDriver()
		hold.press(driver)
		vi.advanceTimersByTime(HOLD_DELAY_MS)

		hold.release()
		steps[0].result.reject(new Error('stopped before reaching target'))
		await flush()

		expect(stop).toHaveBeenCalledTimes(1)
		expect(hold.failure).toBeUndefined()
		expect(hold.phase).toBe('idle')
	})

	it('cancel during a lookahead hold drops the queued plan', async () => {
		const { hold } = await holdWithQueuedPlan()

		hold.cancel()

		expect(hold.phase).toBe('moving')
	})

	it('cancel during a lookahead hold aborts the planning in flight', async () => {
		const { hold } = setup(ONE_SEGMENT_PER_EXECUTE)
		const { driver, plans } = createLookaheadDriver()
		hold.press(driver)
		plans[0].result.resolve({ stepNumber: 1 })
		await flush()

		hold.cancel()

		expect(plans[1].signal.aborted).toBe(true)
	})

	it.each(['cancel', 'release'] as const)('%s with no active hold does nothing', async (method) => {
		const { stop, hold } = setup(ONE_SEGMENT_PER_EXECUTE)

		hold[method]()
		await flush()

		expect(stop).not.toHaveBeenCalled()
		expect(hold.phase).toBe('idle')
		expect(hold.failure).toBeUndefined()
	})

	it('at two segments per execute, a stale second segment drops the group with no stop', async () => {
		const { hold, stop, plans, executions, state } = await startTwoSegmentHold()
		await passHoldDelay()
		plans[2].result.resolve({ stepNumber: 3 })
		await flush()
		const fourth = { stepNumber: 4 }
		plans[3].result.resolve(fourth)
		await flush()

		state.stalePlans.add(fourth)
		executions[0].result.resolve()
		await flush()

		expect(executions, 'the group is never sent').toHaveLength(1)
		expect(stop).not.toHaveBeenCalled()
		expect(hold.phase).toBe('idle')
	})

	it('at two segments per execute, a click drops the queued group', async () => {
		const { hold, stop, plans, executions } = await startTwoSegmentHold()
		plans[2].result.resolve({ stepNumber: 3 })
		await flush()
		plans[3].result.resolve({ stepNumber: 4 })
		await flush()

		hold.release()
		executions[0].result.resolve()
		await flush()

		expect(executions, 'the queued group is never sent').toHaveLength(1)
		expect(stop).not.toHaveBeenCalled()
		expect(hold.phase).toBe('idle')
	})
})
