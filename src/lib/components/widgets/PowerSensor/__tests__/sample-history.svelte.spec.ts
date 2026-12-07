import { flushSync } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'

import { createSampleHistory, HISTORY_SAMPLES } from '../sample-history.svelte'

const stops: (() => void)[] = []

function startHistory() {
	const feed = $state<{ updatedAt: number; value: number | undefined; key: string }>({
		updatedAt: 0,
		value: undefined,
		key: 'key',
	})

	let history: ReturnType<typeof createSampleHistory> | undefined
	stops.push(
		$effect.root(() => {
			history = createSampleHistory(
				() => feed.updatedAt,
				() => feed.value,
				() => feed.key
			)
		})
	)

	flushSync()
	function publish(value: number | undefined) {
		feed.value = value
		feed.updatedAt += 1
		flushSync()
	}

	function changeValueWithoutUpdate(value: number) {
		feed.value = value
		flushSync()
	}

	function changeKey(key: string) {
		feed.key = key
		flushSync()
	}

	function samples() {
		return history?.samples ?? []
	}

	return { changeKey, changeValueWithoutUpdate, publish, samples }
}

afterEach(() => {
	for (const stop of stops.splice(0)) stop()
})

describe('createSampleHistory', () => {
	it('keeps each finite value in order', () => {
		const { publish, samples } = startHistory()

		publish(1)
		publish(2)

		expect(samples()).toEqual([1, 2])
	})

	it.each([
		{ name: 'NaN', skipped: Number.NaN },
		{ name: 'Infinity', skipped: Number.POSITIVE_INFINITY },
		{ name: '-Infinity', skipped: Number.NEGATIVE_INFINITY },
	])('skips $name', ({ skipped }) => {
		const { publish, samples } = startHistory()
		publish(1)

		publish(skipped)
		publish(3)

		expect(samples()).toEqual([1, 3])
	})

	it('adds nothing for an undefined value', () => {
		const { publish, samples } = startHistory()
		publish(1)

		publish(undefined)

		expect(samples()).toEqual([1])
	})

	it('adds no sample when the value changes without a new updatedAt', () => {
		const { changeValueWithoutUpdate, publish, samples } = startHistory()
		publish(1)

		changeValueWithoutUpdate(2)

		expect(samples()).toEqual([1])
	})

	it('keeps the newest 72 samples and drops the oldest on the 73rd', () => {
		const { publish, samples } = startHistory()
		for (let value = 1; value <= HISTORY_SAMPLES; value += 1) publish(value)
		expect(samples().slice(0, 2), 'the first two of 72').toEqual([1, 2])

		publish(HISTORY_SAMPLES + 1)

		expect(samples()).toHaveLength(HISTORY_SAMPLES)
		expect(samples().slice(0, 2), 'the first two after the 73rd').toEqual([2, 3])
		expect(samples().at(-1)).toBe(HISTORY_SAMPLES + 1)
	})

	it('clears the history when the reset key changes', () => {
		const { changeKey, publish, samples } = startHistory()
		publish(1)
		publish(2)

		changeKey('other')

		expect(samples()).toEqual([])
	})
})
