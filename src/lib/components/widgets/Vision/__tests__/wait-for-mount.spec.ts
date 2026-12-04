import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MAX_MOUNT_WAIT_FRAMES, waitForMount } from '../wait-for-mount.ts'

describe('waitForMount', () => {
	let queued: Map<number, FrameRequestCallback>
	let lastId: number

	const runQueuedFrames = () => {
		const frames = [...queued.values()]
		queued = new Map()
		for (const frame of frames) frame(0)
	}

	beforeEach(() => {
		queued = new Map()
		lastId = 0
		vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
			lastId += 1
			queued.set(lastId, callback)
			return lastId
		})
		vi.stubGlobal('cancelAnimationFrame', (id: number) => {
			queued.delete(id)
		})
	})

	afterEach(() => {
		vi.unstubAllGlobals()
	})

	it('settles on the first frame where the mount is there', () => {
		const onSettled = vi.fn()
		let isMounted = false
		waitForMount(() => isMounted, onSettled)

		runQueuedFrames()
		runQueuedFrames()
		expect(onSettled, 'it settled before the mount was there').not.toHaveBeenCalled()

		isMounted = true
		runQueuedFrames()

		expect(onSettled).toHaveBeenCalledOnce()
		expect(queued.size).toBe(0)
	})

	it('settles once and stops queueing frames when the mount never comes', () => {
		const onSettled = vi.fn()
		waitForMount(() => false, onSettled)

		for (let frame = 0; frame < MAX_MOUNT_WAIT_FRAMES; frame += 1) runQueuedFrames()
		expect(onSettled, 'it settled before the cap').not.toHaveBeenCalled()

		runQueuedFrames()

		expect(onSettled).toHaveBeenCalledOnce()
		expect(queued.size, 'it queued another frame after the cap').toBe(0)
	})

	it('settles nothing once cancelled after a few frames', () => {
		const onSettled = vi.fn()
		let isMounted = false
		const cancel = waitForMount(() => isMounted, onSettled)
		runQueuedFrames()
		runQueuedFrames()
		runQueuedFrames()

		cancel()
		isMounted = true
		runQueuedFrames()

		expect(onSettled).not.toHaveBeenCalled()
	})
})
