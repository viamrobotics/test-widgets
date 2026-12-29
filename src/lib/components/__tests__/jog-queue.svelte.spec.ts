import { assertExists } from '#lib/assert.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { JogDroppedError } from '../jog-dropped-error'
import { jogMoveOf, type JogQueueTiming, type JogRange, useJogQueue } from '../useJogQueue.svelte'

const TIMING: JogQueueTiming = {
	sendDebounceMs: 200,
	holdRepeatDelayMs: 500,
	holdRepeatIntervalMs: 100,
	resultDisplayMs: 1000,
	noticeDisplayMs: 2000,
}

function from(
	start: number,
	min = Number.NEGATIVE_INFINITY,
	max = Number.POSITIVE_INFINITY
): JogRange {
	return { start, min, max }
}

function createSubject(send = vi.fn().mockResolvedValue(undefined)) {
	return {
		send,
		queue: useJogQueue({ send, timing: TIMING }),
	}
}

function pendingSend() {
	const resolvers: (() => void)[] = []
	const send = vi.fn(
		() =>
			new Promise<void>((resolve) => {
				resolvers.push(resolve)
			})
	)

	function resolveMoves() {
		for (const resolve of resolvers) resolve()
	}

	return { send, resolveMoves }
}

describe('useJogQueue', () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('queues one step on tap', () => {
		const { queue } = createSubject()

		queue.tap(0, 5, from(30))

		expect(queue.entryFor(0)).toEqual({
			key: 0,
			start: 30,
			min: Number.NEGATIVE_INFINITY,
			max: Number.POSITIVE_INFINITY,
			delta: 5,
			status: 'queuing',
		})
	})

	it('sends nothing before the debounce has passed', () => {
		const { send, queue } = createSubject()

		queue.tap(0, 5, from(30))
		vi.advanceTimersByTime(TIMING.sendDebounceMs - 1)

		expect(send).not.toHaveBeenCalled()
	})

	it('sends the target once the debounce has passed', () => {
		const { send, queue } = createSubject()

		queue.tap(0, 5, from(30))
		vi.advanceTimersByTime(TIMING.sendDebounceMs)

		expect(send).toHaveBeenCalledWith(new Map([[0, 35]]), 0)
	})

	it('adds taps within the debounce window into one send from the starting position', () => {
		const { send, queue } = createSubject()

		queue.tap(0, 5, from(30))
		vi.advanceTimersByTime(TIMING.sendDebounceMs - 1)
		queue.tap(0, 5, from(30))
		vi.advanceTimersByTime(TIMING.sendDebounceMs - 1)
		queue.tap(0, -1, from(30))
		vi.advanceTimersByTime(TIMING.sendDebounceMs)

		expect(send).toHaveBeenCalledTimes(1)
		expect(send).toHaveBeenCalledWith(new Map([[0, 39]]), 0)
	})

	it('queues the first step when a hold begins', () => {
		const { queue } = createSubject()

		queue.beginHold(0, 5, from(30))

		expect(queue.entryFor(0)?.delta).toBe(5)
	})

	it('does not repeat before the hold delay has passed', () => {
		const { queue } = createSubject()

		queue.beginHold(0, 5, from(30))
		vi.advanceTimersByTime(TIMING.holdRepeatDelayMs - 1)

		expect(queue.entryFor(0)?.delta).toBe(5)
	})

	it('repeats every interval once the hold delay has passed', () => {
		const { queue } = createSubject()

		queue.beginHold(0, 5, from(30))
		vi.advanceTimersByTime(TIMING.holdRepeatDelayMs + TIMING.holdRepeatIntervalMs * 2)

		expect(queue.entryFor(0)?.delta).toBe(15)
	})

	it('stops repeating after release', () => {
		const { queue } = createSubject()

		queue.beginHold(0, 5, from(30))
		vi.advanceTimersByTime(TIMING.holdRepeatDelayMs + TIMING.holdRepeatIntervalMs * 2)
		queue.endHold()
		vi.advanceTimersByTime(TIMING.holdRepeatIntervalMs * 3)

		expect(queue.entryFor(0)?.delta).toBe(15)
	})

	it('sends once after release', () => {
		const { send, queue } = createSubject()

		queue.beginHold(0, 5, from(30))
		vi.advanceTimersByTime(TIMING.holdRepeatDelayMs + TIMING.holdRepeatIntervalMs * 2)
		queue.endHold()
		vi.advanceTimersByTime(TIMING.sendDebounceMs)

		expect(send.mock.calls, 'sends made').toEqual([[new Map([[0, 45]]), 0]])
	})

	it('stops the first joint repeating when a second joint is held', () => {
		const { queue } = createSubject()

		queue.beginHold(0, 5, from(0))
		queue.beginHold(1, 5, from(0))
		vi.advanceTimersByTime(TIMING.holdRepeatDelayMs + TIMING.holdRepeatIntervalMs * 3)

		expect(
			[queue.entryFor(0)?.delta, queue.entryFor(1)?.delta],
			'delta of joint 0 and joint 1'
		).toEqual([5, 20])
	})

	it('does nothing when a hold ends with none begun', () => {
		const { send, queue } = createSubject()

		queue.endHold()
		vi.advanceTimersByTime(TIMING.sendDebounceMs)

		expect(send).not.toHaveBeenCalled()
	})

	it('keeps each joint on its own entry and debounce', () => {
		const { send, queue } = createSubject()

		queue.tap(0, 5, from(10))
		vi.advanceTimersByTime(100)
		queue.tap(1, -5, from(20))

		expect(queue.entryFor(0)).toMatchObject({ delta: 5, status: 'queuing' })
		expect(queue.entryFor(1)).toMatchObject({ delta: -5, status: 'queuing' })
		expect(send).not.toHaveBeenCalled()

		vi.advanceTimersByTime(TIMING.sendDebounceMs - 100)
		expect(send).toHaveBeenCalledTimes(1)
		expect(send).toHaveBeenLastCalledWith(new Map([[0, 15]]), 0)

		vi.advanceTimersByTime(100)
		expect(send).toHaveBeenCalledTimes(2)
	})

	it('folds a joint still moving into the next send so it is not dragged back', async () => {
		const { send, resolveMoves } = pendingSend()
		const { queue } = createSubject(send)

		queue.tap(0, 5, from(10))
		vi.advanceTimersByTime(TIMING.sendDebounceMs)
		expect(queue.entryFor(0)?.status).toBe('sending')

		queue.tap(1, 5, from(20))
		vi.advanceTimersByTime(TIMING.sendDebounceMs)

		expect(send).toHaveBeenLastCalledWith(
			new Map([
				[0, 15],
				[1, 25],
			]),
			1
		)

		resolveMoves()
		await vi.advanceTimersByTimeAsync(0)
		expect(queue.entryFor(0)?.status).toBe('sent')
		expect(queue.entryFor(1)?.status).toBe('sent')
	})

	it('lets a sent joint finish its result display while another joint is jogged', async () => {
		const { queue } = createSubject()

		queue.tap(0, 5, from(10))
		await vi.advanceTimersByTimeAsync(TIMING.sendDebounceMs)
		expect(queue.entryFor(0)?.status, 'status of joint 0 before joint 1 is jogged').toBe('sent')

		queue.tap(1, 5, from(20))
		vi.advanceTimersByTime(TIMING.resultDisplayMs)

		expect(queue.entryFor(0), 'entry of joint 0 after its result display').toBeUndefined()
	})

	it('keeps jogging another joint through the first joint result display', async () => {
		const { queue } = createSubject()

		queue.tap(0, 5, from(10))
		await vi.advanceTimersByTimeAsync(TIMING.sendDebounceMs)
		queue.tap(1, 5, from(20))
		vi.advanceTimersByTime(TIMING.resultDisplayMs)

		expect(queue.entryFor(1)).toMatchObject({ delta: 5, status: 'sending' })
	})

	it('starts a fresh entry when a joint showing a result is pressed again', async () => {
		const { queue } = createSubject()

		queue.tap(0, 5, from(10))
		await vi.advanceTimersByTimeAsync(TIMING.sendDebounceMs)
		queue.tap(0, 3, from(15))

		expect(queue.entryFor(0)).toMatchObject({
			start: 15,
			delta: 3,
			status: 'queuing',
		})
	})

	it('does not clear the fresh entry on the earlier result timer', async () => {
		const { queue } = createSubject()

		queue.tap(0, 5, from(10))
		await vi.advanceTimersByTimeAsync(TIMING.sendDebounceMs)
		queue.tap(0, 3, from(15))
		await vi.advanceTimersByTimeAsync(TIMING.resultDisplayMs)

		expect(queue.entryFor(0)).toMatchObject({ delta: 3, status: 'sent' })
	})

	it('clamps a step that would cross the joint limit to the limit', () => {
		const { send, queue } = createSubject()

		queue.tap(0, 15, from(350, -360, 360))

		expect(queue.entryFor(0)?.delta).toBe(10)
		vi.advanceTimersByTime(TIMING.sendDebounceMs)
		expect(send).toHaveBeenCalledWith(new Map([[0, 360]]), 0)
	})

	it('stops growing at the limit while held', () => {
		const { send, queue } = createSubject()

		queue.beginHold(0, 5, from(350, -360, 360))
		vi.advanceTimersByTime(TIMING.holdRepeatDelayMs + TIMING.holdRepeatIntervalMs * 5)

		expect(queue.entryFor(0)?.delta).toBe(10)

		queue.endHold()
		vi.advanceTimersByTime(TIMING.sendDebounceMs)
		expect(send).toHaveBeenCalledWith(new Map([[0, 360]]), 0)
	})

	it('does not send when the joint is already at its limit', () => {
		const { send, queue } = createSubject()

		queue.tap(0, 5, from(360, -360, 360))
		vi.advanceTimersByTime(TIMING.sendDebounceMs)

		expect(send).not.toHaveBeenCalled()
		expect(queue.entryFor(0)).toBeUndefined()
	})

	it('marks the entry failed when the move rejects', async () => {
		const { queue } = createSubject(vi.fn().mockRejectedValue(new Error('arm offline')))

		queue.tap(0, 5, from(0))
		await vi.advanceTimersByTimeAsync(TIMING.sendDebounceMs)

		expect(queue.entryFor(0)?.status).toBe('failed')
	})

	it('marks the entry dropped, with no move to draw, when nothing was sent', async () => {
		const { queue } = createSubject(vi.fn().mockRejectedValue(new JogDroppedError('arm')))

		queue.tap(0, 5, from(0))
		await vi.advanceTimersByTimeAsync(TIMING.sendDebounceMs)

		const entry = queue.entryFor(0)
		assertExists(entry, 'The dropped entry is gone')
		expect(entry.status).toBe('dropped')
		expect(entry.notice).toBe('Not sent. The arm was already moving.')
		expect(jogMoveOf(entry)).toBeUndefined()
	})

	it('keeps a dropped entry past the result time, and clears it after the notice time', async () => {
		const { queue } = createSubject(vi.fn().mockRejectedValue(new JogDroppedError('arm')))
		queue.tap(0, 5, from(0))
		await vi.advanceTimersByTimeAsync(TIMING.sendDebounceMs)

		await vi.advanceTimersByTimeAsync(TIMING.resultDisplayMs)
		expect(queue.entryFor(0)?.status).toBe('dropped')
		await vi.advanceTimersByTimeAsync(TIMING.noticeDisplayMs - TIMING.resultDisplayMs)

		expect(queue.entryFor(0)).toBeUndefined()
	})

	it('clears a failed entry after the result display time', async () => {
		const { queue } = createSubject(vi.fn().mockRejectedValue(new Error('arm offline')))

		queue.tap(0, 5, from(0))
		await vi.advanceTimersByTimeAsync(TIMING.sendDebounceMs)
		await vi.advanceTimersByTimeAsync(TIMING.resultDisplayMs)

		expect(queue.entryFor(0)).toBeUndefined()
	})

	it('leaves a failed joint out of the next send', async () => {
		const { send, queue } = createSubject(
			vi.fn().mockRejectedValueOnce(new Error('arm offline')).mockResolvedValue(undefined)
		)

		queue.tap(0, 5, from(10))
		await vi.advanceTimersByTimeAsync(TIMING.sendDebounceMs)
		queue.tap(1, 5, from(20))
		await vi.advanceTimersByTimeAsync(TIMING.sendDebounceMs)

		expect(send).toHaveBeenLastCalledWith(new Map([[1, 25]]), 1)
	})

	it('clamps a reversed step against the start position', () => {
		const { send, queue } = createSubject()

		queue.tap(0, 5, from(358, -360, 360))
		queue.tap(0, -5, from(358, -360, 360))
		vi.advanceTimersByTime(TIMING.sendDebounceMs)

		expect(send).toHaveBeenCalledWith(new Map([[0, 355]]), 0)
	})

	it('ignores presses on a joint while its move is in flight', () => {
		const { send } = pendingSend()
		const { queue } = createSubject(send)

		queue.tap(0, 5, from(0))
		vi.advanceTimersByTime(TIMING.sendDebounceMs)
		expect(queue.entryFor(0)?.status).toBe('sending')

		queue.tap(0, 5, from(0))
		expect(queue.entryFor(0)).toMatchObject({ delta: 5, status: 'sending' })
	})

	it('drops a queue that nets to zero without sending', () => {
		const { send, queue } = createSubject()

		queue.tap(0, 5, from(0))
		queue.tap(0, -5, from(0))
		vi.advanceTimersByTime(TIMING.sendDebounceMs)

		expect(send).not.toHaveBeenCalled()
		expect(queue.entryFor(0)).toBeUndefined()
	})

	it('dispose cancels the pending sends', () => {
		const { send, queue } = createSubject()

		queue.tap(0, 5, from(0))
		queue.tap(1, 5, from(0))
		queue.dispose()
		vi.advanceTimersByTime(TIMING.sendDebounceMs)

		expect(send).not.toHaveBeenCalled()
	})

	it('dispose stops a hold from repeating', () => {
		const { queue } = createSubject()

		queue.beginHold(0, 5, from(0))
		queue.dispose()
		vi.advanceTimersByTime(TIMING.holdRepeatDelayMs + TIMING.holdRepeatIntervalMs * 3)

		expect(queue.entryFor(0)?.delta).toBe(5)
	})

	it('dispose cancels the pending result clear', async () => {
		const { queue } = createSubject()

		queue.tap(0, 5, from(0))
		await vi.advanceTimersByTimeAsync(TIMING.sendDebounceMs)
		queue.dispose()
		await vi.advanceTimersByTimeAsync(TIMING.resultDisplayMs)

		expect(queue.entryFor(0)?.status).toBe('sent')
	})

	it('drops a queued entry on cancel and sends nothing after the debounce', () => {
		const { queue, send } = createSubject()
		queue.tap(0, 5, from(10))

		queue.cancel()
		vi.advanceTimersByTime(TIMING.sendDebounceMs)

		expect([queue.entryFor(0), send.mock.calls.length]).toEqual([undefined, 0])
	})

	it('stops a held repeat on cancel, so the release sends nothing', () => {
		const { queue, send } = createSubject()
		queue.beginHold(0, 5, from(10))

		queue.cancel()
		vi.advanceTimersByTime(TIMING.holdRepeatDelayMs + TIMING.holdRepeatIntervalMs)
		queue.endHold()
		vi.advanceTimersByTime(TIMING.sendDebounceMs)

		expect([queue.entryFor(0), send.mock.calls.length]).toEqual([undefined, 0])
	})

	it('keeps a move in flight on cancel', () => {
		const { send } = pendingSend()
		const { queue } = createSubject(send)
		queue.tap(0, 5, from(10))
		vi.advanceTimersByTime(TIMING.sendDebounceMs)

		queue.cancel()

		expect(queue.entryFor(0)?.status).toBe('sending')
	})

	it('sets the queued target outright on a seek', () => {
		const { queue } = createSubject()
		queue.tap(0, 5, from(10))

		queue.seek(0, 40, from(10))

		expect(queue.entryFor(0)?.delta).toBe(30)
	})

	it('clamps a seek to the limits', () => {
		const { queue } = createSubject()

		queue.seek(0, 400, from(10, -180, 180))

		expect(queue.entryFor(0)?.delta).toBe(170)
	})

	it('drops the entry on a seek back to the start', () => {
		const { queue } = createSubject()
		queue.seek(0, 40, from(10))

		queue.seek(0, 10, from(10))

		expect(queue.entryFor(0)).toBeUndefined()
	})

	it('sends nothing until the seek ends', () => {
		const { queue, send } = createSubject()

		queue.seek(0, 40, from(10))
		vi.advanceTimersByTime(TIMING.sendDebounceMs)

		expect(send).not.toHaveBeenCalled()
	})

	it('sends the sought target once the seek ends and the row goes quiet', () => {
		const { queue, send } = createSubject()
		queue.seek(0, 40, from(10))

		queue.endSeek(0)
		vi.advanceTimersByTime(TIMING.sendDebounceMs)

		expect(send).toHaveBeenCalledWith(new Map([[0, 40]]), 0)
	})

	it('ignores a seek while the row sends', () => {
		const { send } = pendingSend()
		const { queue } = createSubject(send)
		queue.tap(0, 5, from(10))
		vi.advanceTimersByTime(TIMING.sendDebounceMs)

		queue.seek(0, 40, from(10))

		expect(queue.entryFor(0)).toMatchObject({ delta: 5, status: 'sending' })
	})
})
