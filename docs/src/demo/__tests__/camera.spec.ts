import { Code } from '@connectrpc/connect'
import { CameraClient } from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine } from '../demo-machine'
import { demoResource } from '../resources/camera'

describe('demo camera', () => {
	let pendingFrames: Map<number, FrameRequestCallback>
	let lastFrameHandle: number
	let stopTrack: ReturnType<typeof vi.fn>

	beforeEach(() => {
		pendingFrames = new Map()
		lastFrameHandle = 0
		stopTrack = vi.fn()

		vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
			lastFrameHandle += 1
			pendingFrames.set(lastFrameHandle, callback)
			return lastFrameHandle
		})
		vi.stubGlobal('cancelAnimationFrame', (handle: number) => {
			pendingFrames.delete(handle)
		})
		vi.stubGlobal('document', {
			createElement: () => ({
				getContext: () => ({ fillRect: vi.fn(), fillText: vi.fn() }),
				captureStream: () => ({ getTracks: () => [{ stop: stopTrack }] }),
			}),
		})
	})

	afterEach(() => {
		vi.unstubAllGlobals()
	})

	function runFrame(): void {
		const callbacks = [...pendingFrames.values()]
		pendingFrames.clear()
		for (const callback of callbacks) {
			callback(0)
		}
	}

	function openCamera() {
		const instance = demoResource.create({})
		const { videoSource } = instance
		if (videoSource === undefined) {
			throw new Error('The demo camera has no video source')
		}
		videoSource.open()
		return { instance, videoSource }
	}

	it('schedules no frame when a machine is created', () => {
		const machine = createDemoMachine()

		expect(pendingFrames.size).toBe(0)
		machine.dispose()
	})

	it('leaves no frame pending and stops the track on close', () => {
		const { videoSource } = openCamera()
		runFrame()
		expect(pendingFrames.size).toBe(1)

		videoSource.close()

		expect(pendingFrames.size).toBe(0)
		expect(stopTrack).toHaveBeenCalledOnce()
	})

	it('leaves no frame pending and stops the track on dispose', () => {
		const { instance } = openCamera()
		runFrame()

		instance.dispose?.()

		expect(pendingFrames.size).toBe(0)
		expect(stopTrack).toHaveBeenCalledOnce()
	})

	it('runs one frame loop after opening twice', () => {
		const { videoSource } = openCamera()

		videoSource.open()
		runFrame()

		expect(pendingFrames.size).toBe(1)
		expect(stopTrack).toHaveBeenCalledOnce()
	})

	it('rejects an unknown image source name', async () => {
		const machine = createDemoMachine()
		const camera = new CameraClient(machine.client, demoResourceName('camera'))

		await expect(camera.getImages(['thermal'])).rejects.toMatchObject({
			code: Code.InvalidArgument,
		})
		machine.dispose()
	})
})
