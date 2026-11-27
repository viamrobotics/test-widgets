import { afterEach, describe, expect, it } from 'vitest'

import { captureVideoFrame } from '../capture-video-frame'

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47]

const stoppers: (() => void)[] = []

afterEach(() => {
	for (const stop of stoppers.splice(0)) stop()
})

const playingVideo = async (width: number, height: number) => {
	const canvas = document.createElement('canvas')
	canvas.width = width
	canvas.height = height
	const context = canvas.getContext('2d')
	if (!context) throw new Error('No 2D context to draw the test frame')
	let shade = 255
	const paint = () => {
		shade = shade === 255 ? 254 : 255
		context.fillStyle = `rgb(${shade} 0 0)`
		context.fillRect(0, 0, width, height)
	}
	const stream = canvas.captureStream()
	paint()
	const timer = setInterval(paint, 16)

	const video = document.createElement('video')
	video.muted = true
	video.srcObject = stream
	stoppers.push(() => {
		clearInterval(timer)
		video.pause()
		video.srcObject = null
		for (const track of stream.getTracks()) track.stop()
	})
	await video.play()
	await expect.poll(() => video.videoWidth, { message: 'the video presents a frame' }).toBe(width)
	return video
}

describe('captureVideoFrame', () => {
	it('copies the playing frame into a PNG at the video size', async () => {
		const video = await playingVideo(64, 48)

		const capture = await captureVideoFrame(video)

		expect(capture.mimeType).toBe('image/png')
		expect([...capture.binaryData.subarray(0, 4)]).toEqual(PNG_SIGNATURE)
		const bitmap = await createImageBitmap(new Blob([new Uint8Array(capture.binaryData)]))
		expect(bitmap.width).toBe(64)
		expect(bitmap.height).toBe(48)
	})

	it('copies the pixels the video shows', async () => {
		const video = await playingVideo(16, 16)

		const capture = await captureVideoFrame(video)

		const bitmap = await createImageBitmap(new Blob([new Uint8Array(capture.binaryData)]))
		const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
		if (!context) throw new Error('No 2D context to read the capture')
		context.drawImage(bitmap, 0, 0)
		const [red, green, blue] = context.getImageData(8, 8, 1, 1).data
		expect(red).toBeGreaterThan(200)
		expect(green).toBeLessThan(60)
		expect(blue).toBeLessThan(60)
	})

	it('throws when the video has no frame yet', async () => {
		const video = document.createElement('video')

		await expect(captureVideoFrame(video)).rejects.toThrow('The feed has no frame to capture yet')
	})
})
