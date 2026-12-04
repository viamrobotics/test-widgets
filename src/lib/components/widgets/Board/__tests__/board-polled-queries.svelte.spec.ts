import { BoardClient } from '@viamrobotics/sdk'
import {
	createResourceClient,
	createResourceQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { flushSync } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'

import { createPolledQueries } from '../board-polled-queries.svelte'

type PinQuery = ReturnType<typeof createResourceQuery<BoardClient, 'getGPIO'>>

const stops: (() => void)[] = []

afterEach(() => {
	for (const stop of stops.splice(0)) stop()
})

const createQuery = (index: number) => {
	const created: PinQuery[] = []
	stops.push(
		$effect.root(() => {
			const client = createResourceClient(
				BoardClient,
				() => 'test-part',
				() => 'test-board'
			)
			created.push(createResourceQuery(client, 'getGPIO', (): [string] => [String(index)]))
		})
	)
	const [query] = created
	if (query === undefined) throw new Error('No query was created')
	return query
}

describe('createPolledQueries', () => {
	it('lists no queries before a row registers', () => {
		const polled = createPolledQueries()

		expect(polled.all).toEqual([])
	})

	it('lists every registered row queries in registration order', () => {
		const first = createQuery(1)
		const second = createQuery(2)
		const third = createQuery(3)
		const polled = createPolledQueries()

		polled.register('d1', () => [first, second])
		polled.register('d2', () => [third])

		expect(polled.all).toHaveLength(3)
		expect(polled.all[0]).toBe(first)
		expect(polled.all[1]).toBe(second)
		expect(polled.all[2]).toBe(third)
	})

	it('drops a row queries when the returned call runs', () => {
		const first = createQuery(1)
		const second = createQuery(2)
		const polled = createPolledQueries()
		const dropFirst = polled.register('d1', () => [first])
		polled.register('d2', () => [second])

		dropFirst()

		expect(polled.all).toHaveLength(1)
		expect(polled.all[0]).toBe(second)
	})

	it('replaces a row queries when the same name registers again', () => {
		const first = createQuery(1)
		const second = createQuery(2)
		const polled = createPolledQueries()
		polled.register('d1', () => [first])

		polled.register('d1', () => [second])

		expect(polled.all).toHaveLength(1)
		expect(polled.all[0]).toBe(second)
	})

	it('updates an effect that reads the list as rows register and drop', () => {
		const first = createQuery(1)
		const polled = createPolledQueries()
		const counts: number[] = []
		stops.push(
			$effect.root(() => {
				$effect(() => {
					counts.push(polled.all.length)
				})
			})
		)
		flushSync()

		const drop = polled.register('d1', () => [first])
		flushSync()
		drop()
		flushSync()

		expect(counts).toEqual([0, 1, 0])
	})
})
