import { Code } from '@connectrpc/connect'
import { TaskClient, TaskPhase } from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

const EARLY_MS = 1000
const LATER_MS = 2000
const FAR_FUTURE_MS = 60_000
const PART = 'flange'
const STEP_COUNT = 4

describe('demo task', () => {
	let machine: DemoMachine | undefined

	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		machine?.dispose()
		machine = undefined
		vi.useRealTimers()
	})

	function demoTask() {
		machine = createDemoMachine()
		return new TaskClient(machine.client, demoResourceName('task'))
	}

	it('is idle with no last result and no timer before a run', async () => {
		const task = demoTask()

		const status = await task.getTaskStatus()
		await task.stop()

		expect(status.phase).toBe(TaskPhase.IDLE)
		expect(status.lastResult).toBeUndefined()
		expect(status.startedAt).toBeUndefined()
		expect(status.progress).toBeUndefined()
		expect(vi.getTimerCount()).toBe(0)
	})

	it('raises progress and holds the run call until the run ends', async () => {
		const task = demoTask()
		let hasResolved = false
		const run = task.run({ part: PART }).then((result) => {
			hasResolved = true
			return result
		})
		await vi.advanceTimersByTimeAsync(EARLY_MS)
		const early = await task.getTaskStatus()
		await vi.advanceTimersByTimeAsync(LATER_MS)
		const later = await task.getTaskStatus()

		expect(hasResolved).toBe(false)
		expect(early.phase).toBe(TaskPhase.RUNNING)
		expect(early.startedAt).toBeDefined()
		expect(early.progress?.fraction).toBeGreaterThan(0)
		expect(later.progress?.fraction).toBeGreaterThan(early.progress?.fraction ?? 1)
		expect(later.progress?.message).not.toBe(early.progress?.message)

		await vi.advanceTimersByTimeAsync(FAR_FUTURE_MS)
		const result = await run

		expect(result.outcome).toBe('done')
		expect(result.output?.fields['part']?.kind.value).toBe(PART)
		expect(result.output?.fields['stepsCompleted']?.kind.value).toBe(STEP_COUNT)
		const status = await task.getTaskStatus()
		expect(status.phase).toBe(TaskPhase.IDLE)
		expect(status.lastResult?.outcome).toBe('done')
		expect(status.progress).toBeUndefined()
		expect(vi.getTimerCount()).toBe(0)
	})

	it('ends a run early on Stop with the cancelled outcome', async () => {
		const task = demoTask()
		const run = task.run()
		await vi.advanceTimersByTimeAsync(EARLY_MS)

		await task.stop()

		await expect(run).resolves.toMatchObject({ outcome: 'cancelled' })
		const status = await task.getTaskStatus()
		expect(status.phase).toBe(TaskPhase.IDLE)
		expect(status.lastResult?.outcome).toBe('cancelled')
		expect(vi.getTimerCount()).toBe(0)
	})

	it('rejects a second run while one is in flight and leaves the first running', async () => {
		const task = demoTask()
		const run = task.run()
		await vi.advanceTimersByTimeAsync(EARLY_MS)

		await expect(task.run()).rejects.toMatchObject({ code: Code.FailedPrecondition })

		expect(vi.getTimerCount()).toBe(1)
		await vi.advanceTimersByTimeAsync(FAR_FUTURE_MS)
		await expect(run).resolves.toMatchObject({ outcome: 'done' })
	})

	it('clears the timer and settles a pending run on dispose', async () => {
		const task = demoTask()
		const run = task.run()
		await vi.advanceTimersByTimeAsync(EARLY_MS)
		expect(vi.getTimerCount()).toBe(1)

		machine?.dispose()

		await expect(run).resolves.toMatchObject({ outcome: 'cancelled' })
		expect(vi.getTimerCount()).toBe(0)
	})
})
