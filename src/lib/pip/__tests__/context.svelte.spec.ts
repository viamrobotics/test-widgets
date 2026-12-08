import { render } from '@testing-library/svelte'
import { tick } from 'svelte'
import { describe, expect, it, vi } from 'vitest'

import { cameraPipKey, providePip } from '../context.svelte'
import PipConsumer from './fixtures/PipConsumer.svelte'
import PipHost from './fixtures/PipHost.svelte'

function openingWindow() {
	return Promise.resolve(Object.assign(new EventTarget(), { width: 1, height: 1, onresize: null }))
}

async function renderPip() {
	vi.spyOn(HTMLMediaElement.prototype, 'readyState', 'get').mockReturnValue(
		HTMLMediaElement.HAVE_ENOUGH_DATA
	)

	vi.spyOn(HTMLVideoElement.prototype, 'requestPictureInPicture').mockImplementation(openingWindow)
	let provided: ReturnType<typeof providePip> | undefined
	render(PipHost, {
		props: {
			onprovide: (pip) => {
				provided = pip
			},
		},
	})

	await tick()
	if (!provided) throw new Error('PipHost did not provide a player')
	return provided
}

function playerVideo() {
	const video = document.body.querySelector('video')
	if (!video) throw new Error('The pip player mounted no video')
	return video
}

describe('providePip', () => {
	it('plays the stream of the part it was toggled for when two parts share a camera name', async () => {
		const pip = await renderPip()
		const partA = { partID: 'part-a', resourceName: 'camera-1' }
		const partB = { partID: 'part-b', resourceName: 'camera-1' }
		const streamA = document.createElement('canvas').captureStream()
		const streamB = document.createElement('canvas').captureStream()
		pip.setStream(cameraPipKey(partA), streamA)
		pip.setStream(cameraPipKey(partB), streamB)

		await pip.toggle(cameraPipKey(partA), partA)

		expect(playerVideo().srcObject).toBe(streamA)
	})

	it('reports the toggled key as active once the window opens', async () => {
		const pip = await renderPip()
		const camera = { partID: 'part-a', resourceName: 'camera-1' }
		pip.setStream(cameraPipKey(camera), document.createElement('canvas').captureStream())

		await pip.toggle(cameraPipKey(camera), camera)

		expect(pip.key).toBe(cameraPipKey(camera))
		expect(pip.readyState).toBe('active')
	})
})

describe('usePip', () => {
	it('throws an error naming WidgetsProvider when no provider sits above', () => {
		expect(() => render(PipConsumer)).toThrow(/WidgetsProvider/)
	})
})
