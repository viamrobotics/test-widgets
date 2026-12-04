import { render } from '@testing-library/svelte'
import { describe, expect, it, vi } from 'vitest'

import Lookup from './__fixtures__/ResourceWidgetStateLookup.svelte'
import LookupProbe from './__fixtures__/ResourceWidgetStateLookupProbe.svelte'
import Pair from './__fixtures__/ResourceWidgetStatePair.svelte'
import Probe, { createdCount } from './__fixtures__/ResourceWidgetStateProbe.svelte'
import TwoProviders from './__fixtures__/ResourceWidgetStateTwoProviders.svelte'

const collectStates = () => {
	const states = new Map<string, object>()
	return { states, onState: (label: string, state: object) => states.set(label, state) }
}

describe('defineResourceState', () => {
	it('gives two widgets naming the same resource under one provider the same state', () => {
		const { states, onState } = collectStates()

		render(Pair, {
			first: { partID: 'part-1', resourceName: 'arm-1' },
			second: { partID: 'part-1', resourceName: 'arm-1' },
			onState,
		})

		expect(states.get('first')).toBe(states.get('second'))
	})

	it.each([
		{ differs: 'part ID', second: { partID: 'part-2', resourceName: 'arm-1' } },
		{ differs: 'resource name', second: { partID: 'part-1', resourceName: 'arm-2' } },
	])('gives a different $differs its own state', ({ second }) => {
		const { states, onState } = collectStates()

		render(Pair, {
			first: { partID: 'part-1', resourceName: 'arm-1' },
			second,
			onState,
		})

		expect(states.get('first')).not.toBe(states.get('second'))
	})

	it('keeps separate states for the same resource under two providers', () => {
		const { states, onState } = collectStates()

		render(TwoProviders, { partID: 'part-1', resourceName: 'arm-1', onState })

		expect(states.get('first')).not.toBe(states.get('second'))
	})

	it('keeps a state after the widget that first asked for it unmounts', async () => {
		const { states, onState } = collectStates()
		const target = { partID: 'part-1', resourceName: 'arm-1' }
		const { rerender } = render(Pair, {
			first: target,
			second: target,
			showSecond: false,
			onState,
		})

		await rerender({ first: target, second: target, showFirst: false, showSecond: false, onState })
		await rerender({ first: target, second: target, showFirst: false, showSecond: true, onState })

		expect(states.get('second')).toBe(states.get('first'))
	})

	it.each([
		{ rows: 'the same pair under one provider', second: 'arm-1', created: 1 },
		{ rows: 'two pairs under one provider', second: 'arm-2', created: 2 },
	])('creates the state once per pair for $rows', ({ second, created }) => {
		const before = createdCount()

		render(Pair, {
			first: { partID: 'part-1', resourceName: 'arm-1' },
			second: { partID: 'part-1', resourceName: second },
			onState: () => undefined,
		})

		expect(createdCount() - before).toBe(created)
	})

	it('creates the state once per provider for the same pair', () => {
		const before = createdCount()

		render(TwoProviders, { partID: 'part-1', resourceName: 'arm-1', onState: () => undefined })

		expect(createdCount() - before).toBe(2)
	})

	it('throws a TypeError naming two strings or two getters for mixed arguments', () => {
		const target = { partID: 'part-1', resourceName: 'arm-1' }

		expect(() =>
			render(Pair, { first: target, second: target, mixed: true, onState: () => undefined })
		).toThrow(/two strings or two getters/)
	})

	it.each([
		{ form: 'string form', subject: Probe },
		{ form: 'lookup form at setup', subject: LookupProbe },
	])(
		'throws an error naming WidgetsProvider in the $form when no provider sits above',
		({ subject }) => {
			expect(() =>
				render(subject, { partID: 'part-1', resourceName: 'arm-1', onState: () => undefined })
			).toThrow(/WidgetsProvider/)
		}
	)

	describe('the lookup form', () => {
		it.each([
			{ field: 'part ID', next: { partID: 'part-2', resourceName: 'arm-1' } },
			{ field: 'resource name', next: { partID: 'part-1', resourceName: 'arm-2' } },
		])('follows a change to the $field', async ({ next }) => {
			const onState = vi.fn<(state: object) => void>()
			const { rerender } = render(Lookup, { partID: 'part-1', resourceName: 'arm-1', onState })
			const first = onState.mock.lastCall?.[0]

			await rerender({ ...next, onState })

			expect(onState.mock.lastCall?.[0]).not.toBe(first)
		})

		it("returns the first pair's state when the pair comes back", async () => {
			const onState = vi.fn<(state: object) => void>()
			const { rerender } = render(Lookup, { partID: 'part-1', resourceName: 'arm-1', onState })
			const first = onState.mock.lastCall?.[0]

			await rerender({ partID: 'part-2', resourceName: 'arm-1', onState })
			await rerender({ partID: 'part-1', resourceName: 'arm-1', onState })

			expect(onState.mock.lastCall?.[0]).toBe(first)
		})
	})
})
