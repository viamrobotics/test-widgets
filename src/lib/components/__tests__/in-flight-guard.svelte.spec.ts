import { describe, expect, it, vi } from 'vitest'

import { createInFlightGuard, type InFlightGuard } from '../in-flight-guard.svelte'

interface Deferred {
	promise: Promise<void>
	resolve: () => void
	reject: (reason: unknown) => void
}

const deferred = (): Deferred => {
	let resolve = () => {}
	let reject: (reason: unknown) => void = () => {}
	const promise = new Promise<void>((onResolve, onReject) => {
		resolve = () => onResolve()
		reject = onReject
	})
	return { promise, resolve, reject }
}

const startHeldCall = (guard: InFlightGuard) => {
	const call = deferred()
	const outcome = guard.run(() => call.promise)
	return { call, outcome }
}

const settlePaths = [
	{
		path: 'resolves',
		outcome: 'succeeded',
		settle: (guard: InFlightGuard) => {
			const { call, outcome } = startHeldCall(guard)
			call.resolve()
			return outcome
		},
	},
	{
		path: 'rejects',
		outcome: 'failed',
		settle: (guard: InFlightGuard) => {
			const { call, outcome } = startHeldCall(guard)
			call.reject(new Error('move failed'))
			return outcome
		},
	},
	{
		path: 'throws synchronously',
		outcome: 'failed',
		settle: (guard: InFlightGuard) =>
			guard.run(() => {
				throw new Error('bad arguments')
			}),
	},
]

describe('createInFlightGuard', () => {
	it('is busy while a call is in flight', () => {
		const guard = createInFlightGuard()

		startHeldCall(guard)

		expect(guard.isBusy, 'the call has not settled').toBe(true)
	})

	it.each(settlePaths)('reports $outcome when the mutation $path', async ({ outcome, settle }) => {
		const guard = createInFlightGuard()

		await expect(settle(guard)).resolves.toBe(outcome)
	})

	it.each(settlePaths)('is idle again once the mutation $path', async ({ settle }) => {
		const guard = createInFlightGuard()

		await settle(guard)

		expect(guard.isBusy, 'a settled call must release the group').toBe(false)
	})

	it('drops a run made while busy: returns undefined and never calls its mutation', async () => {
		const guard = createInFlightGuard()
		const { call, outcome } = startHeldCall(guard)
		const dropped = vi.fn(() => Promise.resolve())

		const result = guard.run(dropped)

		expect(result).toBeUndefined()
		call.resolve()
		await outcome
		expect(
			dropped,
			'a dropped run must not fire after the first call settles'
		).not.toHaveBeenCalled()
	})

	it('stays busy after a dropped run until the first call settles', async () => {
		const guard = createInFlightGuard()
		const { call, outcome } = startHeldCall(guard)

		guard.run(() => Promise.resolve())

		expect(guard.isBusy, 'a dropped run must not release the group').toBe(true)
		call.resolve()
		await outcome
		expect(guard.isBusy, 'the first call settled').toBe(false)
	})

	it('runs the next call once the group is released', async () => {
		const guard = createInFlightGuard()
		const { call, outcome } = startHeldCall(guard)
		call.resolve()
		await outcome
		const next = vi.fn(() => Promise.resolve())

		const result = guard.run(next)

		await expect(result).resolves.toBe('succeeded')
		expect(next).toHaveBeenCalledTimes(1)
	})

	it('does not block a second guard while the first is busy', async () => {
		const first = createInFlightGuard()
		const second = createInFlightGuard()
		startHeldCall(first)
		const other = vi.fn(() => Promise.resolve())

		const result = second.run(other)

		expect(second.isBusy, 'the second group took its own call').toBe(true)
		await expect(result).resolves.toBe('succeeded')
		expect(other).toHaveBeenCalledTimes(1)
	})
})
