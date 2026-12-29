import { JogDroppedError } from './jog-dropped-error'
import { JOG_RESULT_DISPLAY_MS, type JogMove, type JogMoveStatus } from './jog-move'

export const DEFAULT_JOG_QUEUE_TIMING: JogQueueTiming = {
	sendDebounceMs: 300,
	holdRepeatDelayMs: 400,
	holdRepeatIntervalMs: 150,
	resultDisplayMs: JOG_RESULT_DISPLAY_MS,
	noticeDisplayMs: 3000,
}

/** The row's value when an entry starts, and the limits its target is clamped to, in the row's units. */
export interface JogRange {
	start: number
	min: number
	max: number
}

/** How an entry stands. A `dropped` one was never sent, because another move was in flight. */
export type JogEntryStatus = JogMoveStatus | 'dropped'

export interface JogQueueEntry<TKey> extends JogRange {
	key: TKey
	/** Sum of every queued step, clamped so the target stays inside the limits. */
	delta: number
	status: JogEntryStatus
	/** Why a `dropped` entry was not sent, as a sentence for its row. */
	notice?: string
}

export interface JogQueueTiming {
	/** Quiet time after the last press or repeat before the queued total is sent. */
	sendDebounceMs: number
	/** How long a button is held before it starts repeating. */
	holdRepeatDelayMs: number
	/** Time between repeats while the button stays held. */
	holdRepeatIntervalMs: number
	/** How long the sent or failed result stays visible. */
	resultDisplayMs: number
	/** How long a dropped jog's notice stays visible. Longer than a result, because it is a sentence to read. */
	noticeDisplayMs: number
}

interface JogQueueOptions<TKey> {
	timing?: JogQueueTiming
	// The map holds the row being sent plus any row whose earlier move is still in flight or just
	// finished, so a new move never drags those rows back to a stale value. Rejects when the move
	// fails, and with a `JogDroppedError` when nothing was sent.
	send: (targets: ReadonlyMap<TKey, number>, key: TKey) => Promise<void>
}

/** The value the entry moves its row to. */
export function queuedTarget<TKey>(entry: JogQueueEntry<TKey>) {
	return entry.start + entry.delta
}

/**
 * The move a row draws for its entry, at `target` in the row's units. A dropped jog has none, so the
 * row shows its live value again.
 */
export function jogMoveOf<TKey>(
	entry: JogQueueEntry<TKey>,
	target = queuedTarget(entry)
): JogMove | undefined {
	return entry.status === 'dropped' ? undefined : { target, status: entry.status }
}

/**
 * Collects jog presses into one move per row. Presses within the debounce window, and repeats
 * while a button is held, add to that row's entry. The total is sent once the row's input goes
 * quiet. Each row has its own entry and timers, so jogging a second row leaves the first row's
 * badge to run through sending, its result, and clearing on its own.
 */
export function useJogQueue<TKey>({
	send,
	timing = DEFAULT_JOG_QUEUE_TIMING,
}: JogQueueOptions<TKey>) {
	// $state.raw: the map is replaced wholesale on every change so readers re-run without deep proxies.
	let entries = $state.raw<ReadonlyMap<TKey, JogQueueEntry<TKey>>>(new Map())
	const debounceTimers = new Map<TKey, ReturnType<typeof setTimeout>>()
	const resultTimers = new Map<TKey, ReturnType<typeof setTimeout>>()
	let holdDelayTimer: ReturnType<typeof setTimeout> | undefined
	let holdRepeatTimer: ReturnType<typeof setInterval> | undefined
	let heldKey: TKey | undefined

	function setEntry(key: TKey, entry: JogQueueEntry<TKey> | undefined) {
		const next = new Map(entries)
		if (entry) {
			next.set(key, entry)
		} else {
			next.delete(key)
		}

		entries = next
	}

	function clearHoldTimers() {
		clearTimeout(holdDelayTimer)
		clearInterval(holdRepeatTimer)
	}

	function committedTargets() {
		const targets = new Map<TKey, number>()
		for (const entry of entries.values()) {
			if (entry.status === 'sending' || entry.status === 'sent') {
				targets.set(entry.key, queuedTarget(entry))
			}
		}

		return targets
	}

	async function flush(key: TKey) {
		clearTimeout(debounceTimers.get(key))
		const entry = entries.get(key)
		if (entry?.status !== 'queuing') return
		if (entry.delta === 0) {
			setEntry(key, undefined)
			return
		}

		const sending: JogQueueEntry<TKey> = { ...entry, status: 'sending' }
		setEntry(key, sending)

		let result: Pick<JogQueueEntry<TKey>, 'status' | 'notice'> = { status: 'sent' }
		try {
			await send(committedTargets(), key)
		} catch (error) {
			result =
				error instanceof JogDroppedError
					? { status: 'dropped', notice: error.message }
					: { status: 'failed' }
		}

		setEntry(key, { ...sending, ...result })
		resultTimers.set(
			key,
			setTimeout(
				() => {
					setEntry(key, undefined)
				},
				result.status === 'dropped' ? timing.noticeDisplayMs : timing.resultDisplayMs
			)
		)
	}

	function add(key: TKey, step: number, range: JogRange) {
		clearTimeout(debounceTimers.get(key))
		const current = entries.get(key)
		if (current?.status === 'sending') return

		clearTimeout(resultTimers.get(key))
		if (current?.status === 'queuing') {
			setEntry(key, { ...current, delta: clampDelta(current, current.delta + step) })
			return
		}

		setEntry(key, { key, ...range, delta: clampDelta(range, step), status: 'queuing' })
	}

	function scheduleSend(key: TKey) {
		clearTimeout(debounceTimers.get(key))
		if (entries.get(key)?.status !== 'queuing') return

		debounceTimers.set(
			key,
			setTimeout(() => {
				void flush(key)
			}, timing.sendDebounceMs)
		)
	}

	// A discrete press, such as a keyboard or assistive-technology activation. `range` is only
	// read when the press starts a new entry.
	function tap(key: TKey, step: number, range: JogRange) {
		add(key, step, range)
		scheduleSend(key)
	}

	// A pointer press. Queues one step now and keeps adding while held.
	function beginHold(key: TKey, step: number, range: JogRange) {
		clearHoldTimers()
		heldKey = key
		add(key, step, range)
		holdDelayTimer = setTimeout(() => {
			holdRepeatTimer = setInterval(() => {
				add(key, step, range)
			}, timing.holdRepeatIntervalMs)
		}, timing.holdRepeatDelayMs)
	}

	// A pointer release. Stops repeating and schedules the held row's send.
	function endHold() {
		clearHoldTimers()
		if (heldKey === undefined) return

		scheduleSend(heldKey)
		heldKey = undefined
	}

	// Sets the row's queued target outright instead of adding a step. `endSeek` schedules the
	// send. A target back at the start drops the entry.
	function seek(key: TKey, target: number, range: JogRange) {
		clearTimeout(debounceTimers.get(key))
		const current = entries.get(key)
		if (current?.status === 'sending') return

		clearTimeout(resultTimers.get(key))
		const base = current?.status === 'queuing' ? current : range
		const delta = clampDelta(base, target - base.start)
		setEntry(key, delta === 0 ? undefined : { key, ...base, delta, status: 'queuing' })
	}

	function endSeek(key: TKey) {
		scheduleSend(key)
	}

	// Drops every entry not yet sent, so nothing fires after Stop. A move in flight runs on.
	function cancel() {
		clearHoldTimers()
		heldKey = undefined
		for (const [key, entry] of entries) {
			if (entry.status === 'queuing') {
				clearTimeout(debounceTimers.get(key))
				setEntry(key, undefined)
			}
		}
	}

	function dispose() {
		clearHoldTimers()
		for (const timer of debounceTimers.values()) clearTimeout(timer)
		for (const timer of resultTimers.values()) clearTimeout(timer)
	}

	return {
		entryFor: (key: TKey) => entries.get(key),
		tap,
		beginHold,
		endHold,
		seek,
		endSeek,
		cancel,
		dispose,
	}
}

// A step that would cross a limit is cut at the limit, so 350° jogged by 15° toward a 360° limit moves the remaining 10°.
function clampDelta(range: JogRange, delta: number) {
	return Math.min(Math.max(range.start + delta, range.min), range.max) - range.start
}
