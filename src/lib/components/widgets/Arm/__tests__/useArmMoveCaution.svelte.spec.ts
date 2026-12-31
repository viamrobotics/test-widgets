import type { ArmMoveEstimator } from '@viamrobotics/visualization/lib'

import { flushSync } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CAUTION_SETTLE_MS, useArmMoveCaution } from '../useArmMoveCaution.svelte'

const home = { x: 0, y: 0, z: 0, oX: 0, oY: 0, oZ: 1, theta: 0 }

describe('useArmMoveCaution', () => {
	const estimate = vi.fn<ArmMoveEstimator['estimate']>()
	const estimator = { estimate }
	let jointPositions = $state.raw([0])
	let targetPose = $state.raw<typeof home>()
	let caution: ReturnType<typeof useArmMoveCaution>
	let cleanup: () => void

	async function settle() {
		flushSync()
		await vi.advanceTimersByTimeAsync(CAUTION_SETTLE_MS)
		flushSync()
	}

	beforeEach(() => {
		vi.useFakeTimers()
		estimate.mockReset().mockReturnValue({ isReachable: false })
		jointPositions = [0]
		targetPose = undefined
		cleanup = $effect.root(() => {
			caution = useArmMoveCaution(() => ({
				estimator,
				jointPositions,
				currentPose: home,
				targetPose,
			}))
			$effect(() => void caution.current)
		})
		flushSync()
	})

	afterEach(() => {
		cleanup()
		vi.useRealTimers()
	})

	it('estimates a typed number once, after the typing stops', async () => {
		for (const x of [3, 30, 300]) {
			targetPose = { ...home, x }
			flushSync()
			await vi.advanceTimersByTimeAsync(CAUTION_SETTLE_MS - 1)
		}
		expect(estimate).not.toHaveBeenCalled()

		await settle()

		expect(estimate).toHaveBeenCalledOnce()
		expect(estimate).toHaveBeenCalledWith(
			expect.objectContaining({ targetPose: { ...home, x: 300 } })
		)
	})

	it.each([
		{ place: 'around zero', readings: [0.001, -0.001, 0.001] },
		{ place: 'around a rounding edge', readings: [45.049, 45.051, 45.049] },
	])('does not estimate again for encoder noise $place', async ({ readings }) => {
		targetPose = { ...home, x: 300 }
		for (const reading of readings) {
			jointPositions = [reading]
			await settle()
		}

		expect(estimate).toHaveBeenCalledOnce()
	})

	it('estimates again when slow drift adds up to a real change', async () => {
		targetPose = { ...home, x: 300 }
		for (const reading of [0, 0.06, 0.12]) {
			jointPositions = [reading]
			await settle()
		}

		expect(estimate).toHaveBeenCalledTimes(2)
	})

	it('drops the caution at once when there is no move left', async () => {
		targetPose = { ...home, x: 300 }
		await settle()
		expect(caution.current).toBe('Estimate: could be out of reach')

		targetPose = undefined
		flushSync()

		expect(caution.current).toBeUndefined()
	})
})
