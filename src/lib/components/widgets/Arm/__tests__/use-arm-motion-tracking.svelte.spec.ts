import { ArmClient } from '@viamrobotics/sdk'
import { createResourceClient } from '@viamrobotics/svelte-sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { flushSync } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useArmMotionTracking } from '../use-arm-motion-tracking.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

class MoveInputs {
	isMovePending = $state(false)
}

const stops: (() => void)[] = []

const mountTracking = (refetchPosition: () => Promise<unknown>) => {
	const inputs = new MoveInputs()
	let tracking: ReturnType<typeof useArmMotionTracking> | undefined
	stops.push(
		$effect.root(() => {
			const client = createResourceClient(
				ArmClient,
				() => 'test-part',
				() => 'test-arm'
			)
			tracking = useArmMotionTracking(client, {
				isMovePending: () => inputs.isMovePending,
				refetchPosition,
			})
		})
	)
	flushSync()
	if (tracking === undefined) throw new Error('The tracking hook did not mount')
	return { inputs, tracking }
}

describe('useArmMotionTracking', () => {
	afterEach(() => {
		for (const stop of stops.splice(0)) stop()
	})

	it('does not track an arm at rest', () => {
		stageQuery(ArmClient, 'isMoving', { data: false })
		const { tracking } = mountTracking(() => Promise.resolve())

		expect(tracking.isTracking).toBe(false)
	})

	it('polls the position every 500 ms while the arm is at rest', () => {
		stageQuery(ArmClient, 'isMoving', { data: false })
		const { tracking } = mountTracking(() => Promise.resolve())

		expect(tracking.refetchInterval).toBe(500)
	})

	it('asks the arm whether it is moving every 500 ms', () => {
		mountTracking(() => Promise.resolve())

		expect(queryRequest('isMoving').options.refetchInterval).toBe(500)
	})

	it('tracks while the arm reports it is moving', () => {
		stageQuery(ArmClient, 'isMoving', { data: true })
		const { tracking } = mountTracking(() => Promise.resolve())

		expect(tracking.isTracking).toBe(true)
	})

	it('polls the position every 250 ms while the arm is moving', () => {
		stageQuery(ArmClient, 'isMoving', { data: true })
		const { tracking } = mountTracking(() => Promise.resolve())

		expect(tracking.refetchInterval).toBe(250)
	})

	it('tracks while a move this widget sent is pending', () => {
		stageQuery(ArmClient, 'isMoving', { data: false })
		const { inputs, tracking } = mountTracking(() => Promise.resolve())

		inputs.isMovePending = true
		flushSync()

		expect(tracking.isTracking).toBe(true)
	})

	it('re-reads the position once when the arm stops', () => {
		const refetchPosition = vi.fn(() => Promise.resolve())
		stageQuery(ArmClient, 'isMoving', { data: true })
		mountTracking(refetchPosition)

		stageQuery(ArmClient, 'isMoving', { data: false })
		flushSync()

		expect(refetchPosition).toHaveBeenCalledTimes(1)
	})

	it('keeps tracking until the re-read of the position settles', async () => {
		const { promise, resolve } = Promise.withResolvers<undefined>()
		stageQuery(ArmClient, 'isMoving', { data: true })
		const { tracking } = mountTracking(() => promise)
		stageQuery(ArmClient, 'isMoving', { data: false })
		flushSync()
		const whileRefetching = tracking.isTracking

		resolve(undefined)
		await promise
		await Promise.resolve()
		flushSync()

		expect([whileRefetching, tracking.isTracking]).toEqual([true, false])
	})

	it('does not re-read the position when the arm never moved', () => {
		const refetchPosition = vi.fn(() => Promise.resolve())
		stageQuery(ArmClient, 'isMoving', { data: false })
		mountTracking(refetchPosition)

		flushSync()

		expect(refetchPosition).not.toHaveBeenCalled()
	})
})
