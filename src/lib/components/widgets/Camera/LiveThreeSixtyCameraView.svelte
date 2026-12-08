<script lang="ts">
	import { useThrelte } from '@threlte/core'
	import { createStreamClient } from '@viamrobotics/svelte-sdk'
	import { VideoTexture } from 'three'

	import type { PanoCoverage } from './compute-pano-coverage-from-xmp'

	import PanoSphereScene from './PanoSphereScene.svelte'

	interface Props {
		partID: string
		resourceName: string
		coverage?: PanoCoverage | null
	}

	const { partID, resourceName, coverage = null }: Props = $props()

	const stream = createStreamClient(
		() => partID,
		() => resourceName
	)

	// A muted, inline, autoplaying <video> backs the VideoTexture. Mirrors the
	// element setup in live-or-polling-video.svelte; created up front like the
	// other camera widgets create their <img>/<canvas> elements.
	const video = document.createElement('video')
	const { renderer } = useThrelte()

	let map = $state.raw<VideoTexture>()

	video.muted = true
	video.autoplay = true
	video.playsInline = true

	$effect(() => {
		const mediaStream = stream.mediaStream
		if (!mediaStream) {
			video.srcObject = null
			map = undefined
			return
		}

		video.srcObject = mediaStream
		// Pausing in the cleanup rejects a pending play() with an AbortError, which is expected.
		video.play().catch((error: unknown) => {
			if (error instanceof DOMException && error.name === 'AbortError') return
			console.error('Could not play the 360 camera stream', error)
		})

		const texture = new VideoTexture(video)
		texture.colorSpace = renderer.outputColorSpace
		map = texture

		return () => {
			texture.dispose()
			video.pause()
			video.srcObject = null
			map = undefined
		}
	})
</script>

<PanoSphereScene
	{coverage}
	{map}
/>
