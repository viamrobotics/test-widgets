import { render, screen } from '@testing-library/svelte'
import {
	stageStream,
	streamRequests,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../CameraStream.svelte'

const partID = 'test-part'

const resourceName = 'test-camera'

function video() {
	return screen.getByLabelText<HTMLVideoElement>('test-camera stream')
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('CameraStream', () => {
	it("plays the camera's shared stream in the video", async () => {
		const mediaStream = new MediaStream()
		stageStream({ mediaStream })

		render(Subject, { props: { partID, resourceName } })

		await vi.waitFor(() => expect(video().srcObject).toBe(mediaStream))
	})

	it('holds the stream of its own camera on its own part', () => {
		render(Subject, { props: { partID, resourceName } })

		expect(streamRequests()).toEqual([{ partID, name: resourceName, isReleased: false }])
	})

	it('releases the stream on unmount', () => {
		const { unmount } = render(Subject, { props: { partID, resourceName } })

		unmount()

		expect(streamRequests().map((request) => request.isReleased)).toEqual([true])
	})

	it('draws a muted inline video that plays on its own', () => {
		render(Subject, { props: { partID, resourceName } })

		expect({
			muted: video().muted,
			autoplay: video().autoplay,
			playsInline: video().playsInline,
			controls: video().controls,
		}).toEqual({ muted: true, autoplay: true, playsInline: true, controls: false })
	})

	it('draws nothing but the video', () => {
		const { container } = render(Subject, { props: { partID, resourceName } })

		expect([...container.querySelectorAll('*')]).toEqual([video()])
	})

	it("puts the host's classes on the video", () => {
		render(Subject, { props: { partID, resourceName, class: 'size-full object-contain' } })

		expect(video()).toHaveClass('size-full', 'object-contain')
	})

	it('reports a stream error to the host', () => {
		const error = new Error('stream dropped')
		const onerror = vi.fn<(error: Error) => void>()
		stageStream({ error })

		render(Subject, { props: { partID, resourceName, onerror } })

		expect(onerror.mock.calls).toEqual([[error]])
	})

	it('keeps the video when the host takes the error', () => {
		stageStream({ error: new Error('stream dropped') })

		render(Subject, { props: { partID, resourceName, onerror: () => {} } })

		expect(video()).toBeInTheDocument()
	})

	it('shows the error message in place of the video when no host takes it', () => {
		stageStream({ error: new Error('stream dropped') })

		render(Subject, { props: { partID, resourceName } })

		expect(screen.getByText(/stream dropped/u)).toBeVisible()
		expect(screen.queryByLabelText('test-camera stream')).not.toBeInTheDocument()
	})
})
