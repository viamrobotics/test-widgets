/** How a run of sends ended: the outcome of the last value it sent. */
export type LatestWinsOutcome = 'succeeded' | 'failed'

/**
 * Sends one value at a time to a blocking call. A value submitted while a send is in flight is
 * kept, replacing any value kept before it, and sent when that send returns. So at most one call
 * is in flight, the latest value always goes out, and the values in between are dropped.
 */
export interface LatestWinsSender<TValue> {
	/** True from the first send of a run until its last send returns. */
	readonly isSending: boolean
	/** The value whose send is in flight. */
	readonly sending: TValue | undefined
	/** The value waiting for the send in flight to return. */
	readonly pending: TValue | undefined
	/**
	 * Sends `value` when idle and starts a run. While a run is going, `value` becomes the pending
	 * value instead.
	 *
	 * @returns The run's promise, which settles after its last send. It never rejects.
	 */
	submit: (value: TValue) => Promise<LatestWinsOutcome>
	/** Forgets the pending value, so the run ends when the send in flight returns. */
	dropPending: () => void
}

/**
 * Creates a sender over `send`. Call it during component setup.
 *
 * @param send Sends one value and settles when the machine has finished with it.
 */
export function createLatestWinsSender<TValue>(
	send: (value: TValue) => Promise<unknown>
): LatestWinsSender<TValue> {
	// Boxed, so a value that is itself `undefined` still reads as pending.
	let pending = $state.raw<{ value: TValue }>()
	let sending = $state.raw<{ value: TValue }>()
	let run: Promise<LatestWinsOutcome> | undefined

	async function sendOne(value: TValue): Promise<LatestWinsOutcome> {
		try {
			await send(value)
			return 'succeeded'
		} catch {
			return 'failed'
		}
	}

	async function drain(first: TValue): Promise<LatestWinsOutcome> {
		let next: { value: TValue } | undefined = { value: first }
		let outcome: LatestWinsOutcome = 'succeeded'
		while (next !== undefined) {
			sending = next
			outcome = await sendOne(next.value)
			next = pending
			pending = undefined
		}

		sending = undefined
		run = undefined
		return outcome
	}

	function submit(value: TValue) {
		if (run !== undefined) {
			pending = { value }
			return run
		}

		run = drain(value)
		return run
	}

	return {
		get isSending() {
			return sending !== undefined
		},
		get sending() {
			return sending?.value
		},
		get pending() {
			return pending?.value
		},
		submit,
		dropPending: () => {
			pending = undefined
		},
	}
}
