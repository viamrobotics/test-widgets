import { render } from '@testing-library/svelte'
import { describe, expect, it, vi } from 'vitest'

import Lookup from './fixtures/ResourceWidgetStateLookup.svelte'
import LookupProbe from './fixtures/ResourceWidgetStateLookupProbe.svelte'
import NestedProviders from './fixtures/ResourceWidgetStateNestedProviders.svelte'
import Pair from './fixtures/ResourceWidgetStatePair.svelte'
import Probe, { createdCount } from './fixtures/ResourceWidgetStateProbe.svelte'
import TwoProviders from './fixtures/ResourceWidgetStateTwoProviders.svelte'

function collectStates() {
	const states = new Map<string, object>()
	return { states, onstate: (label: string, state: object) => states.set(label, state) }
}

describe('defineResourceState', () => {
	it('gives two widgets naming the same resource under one provider the same state', () => {
		const { states, onstate } = collectStates()

		render(Pair, {
			first: { partID: 'part-1', resourceName: 'arm-1' },
			second: { partID: 'part-1', resourceName: 'arm-1' },
			onstate,
		})

		expect(states.get('first')).toBe(states.get('second'))
	})

	it.each([
		{ differs: 'part ID', second: { partID: 'part-2', resourceName: 'arm-1' } },
		{ differs: 'resource name', second: { partID: 'part-1', resourceName: 'arm-2' } },
	])('gives a different $differs its own state', ({ second }) => {
		const { states, onstate } = collectStates()

		render(Pair, {
			first: { partID: 'part-1', resourceName: 'arm-1' },
			second,
			onstate,
		})

		expect(states.get('first')).not.toBe(states.get('second'))
	})

	it('keeps separate states for the same resource under two providers', () => {
		const { states, onstate } = collectStates()

		render(TwoProviders, { partID: 'part-1', resourceName: 'arm-1', onstate })

		expect(states.get('first')).not.toBe(states.get('second'))
	})

	it('shares one state for the same resource with a provider nested in another', () => {
		const { states, onstate } = collectStates()

		render(NestedProviders, { partID: 'part-1', resourceName: 'arm-1', onstate })

		expect(states.get('inner')).toBe(states.get('outer'))
	})

	it('keeps a state after the widget that first asked for it unmounts', async () => {
		const { states, onstate } = collectStates()
		const target = { partID: 'part-1', resourceName: 'arm-1' }
		const { rerender } = render(Pair, {
			first: target,
			second: target,
			showSecond: false,
			onstate,
		})

		await rerender({ first: target, second: target, showFirst: false, showSecond: false, onstate })
		await rerender({ first: target, second: target, showFirst: false, showSecond: true, onstate })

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
			onstate: () => undefined,
		})

		expect(createdCount() - before).toBe(created)
	})

	it('creates the state once per provider for the same pair', () => {
		const before = createdCount()

		render(TwoProviders, { partID: 'part-1', resourceName: 'arm-1', onstate: () => undefined })

		expect(createdCount() - before).toBe(2)
	})

	it('throws a TypeError naming two strings or two getters for mixed arguments', () => {
		const target = { partID: 'part-1', resourceName: 'arm-1' }

		expect(() =>
			render(Pair, { first: target, second: target, mixed: true, onstate: () => undefined })
		).toThrow(/two strings or two getters/)
	})

	it.each([
		{ form: 'string form', subject: Probe },
		{ form: 'lookup form at setup', subject: LookupProbe },
	])(
		'throws an error naming WidgetsProvider in the $form when no provider sits above',
		({ subject }) => {
			expect(() =>
				render(subject, { partID: 'part-1', resourceName: 'arm-1', onstate: () => undefined })
			).toThrow(/WidgetsProvider/)
		}
	)

	describe('the lookup form', () => {
		it.each([
			{ field: 'part ID', next: { partID: 'part-2', resourceName: 'arm-1' } },
			{ field: 'resource name', next: { partID: 'part-1', resourceName: 'arm-2' } },
		])('follows a change to the $field', async ({ next }) => {
			const onstate = vi.fn<(state: object) => void>()
			const { rerender } = render(Lookup, { partID: 'part-1', resourceName: 'arm-1', onstate })
			const first = onstate.mock.lastCall?.[0]

			await rerender({ ...next, onstate })

			expect(onstate.mock.lastCall?.[0]).not.toBe(first)
		})

		it("returns the first pair's state when the pair comes back", async () => {
			const onstate = vi.fn<(state: object) => void>()
			const { rerender } = render(Lookup, { partID: 'part-1', resourceName: 'arm-1', onstate })
			const first = onstate.mock.lastCall?.[0]

			await rerender({ partID: 'part-2', resourceName: 'arm-1', onstate })
			await rerender({ partID: 'part-1', resourceName: 'arm-1', onstate })

			expect(onstate.mock.lastCall?.[0]).toBe(first)
		})
	})
})
