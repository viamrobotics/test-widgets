<script
	module
	lang="ts"
>
	// The video fills its box, and `object-fit` places the frame in it. The host's box keeps the frame's ratio under Keep ratio.
	const VIDEO_FIT_CLASSES: Record<MediaFit, string> = {
		'keep-ratio': 'object-contain',
		fit: 'object-contain',
		stretch: 'object-fill',
		crop: 'object-cover',
	}
</script>

<script lang="ts">
	import type { QueryObserverResult } from '@tanstack/svelte-query'
	import type { MediaFit } from '#lib/components/MediaFrame/media-fit.js'

	import * as Sentry from '@sentry/svelte'
	import { Progress } from '@viamrobotics/prime-ui'
	import { CameraClient, type RobotClient, StreamClient } from '@viamrobotics/sdk'
	import { useRobotClient } from '@viamrobotics/svelte-sdk'
	import { Section } from '#lib/components/Section/index.js'
	import { formatNumeric } from '#lib/format.js'
	import { useMeasureFps } from '#lib/fps.svelte.js'
	import { cameraPipKey, usePip } from '#lib/pip/context.svelte.js'
	import { toError } from '#lib/to-error.js'
	import { useResizeObserver } from 'runed'
	import { untrack } from 'svelte'

	import { encodeViamDepthBlob, VIAM_DEPTH_MIME_TYPE } from './decode-viam-depth'
	import { type FrameDraw, type VideoFrameInfo } from './live-or-polling-video'
	import { pickImageForSource } from './pick-image-for-source'
	import { pixelUnderCursor } from './pixel-under-cursor'

	interface Props {
		resourceName: string
		partID: string
		isLive: boolean
		data: QueryObserverResult<Awaited<ReturnType<CameraClient['getImages']>>>['data']
		isLoading: boolean
		fit: MediaFit
		error?: QueryObserverResult<Awaited<ReturnType<CameraClient['getImages']>>>['error']
		showMousePositionTooltip?: boolean
		sourceName?: string
		refetch: () => Promise<unknown>
		/** Called on each presented frame. When set, the host draws the fps badge, so the video omits its own. */
		onframe?: (frame: VideoFrameInfo) => void
		/**
		 * Set it to take polling errors off the overlay. The feed keeps its last frame and the next poll
		 * retries. Each failed poll or undecodable frame arrives here, then `undefined` once one succeeds.
		 */
		onpollingerror?: (error: Error | undefined) => void
		/**
		 * Set it to take Live stream errors off the overlay. The stream still stops, and each error
		 * arrives here, so the host can offer the restart.
		 */
		onstreamerror?: (error: Error) => void
	}

	const {
		resourceName,
		partID,
		isLive,
		data,
		error,
		isLoading,
		fit,
		showMousePositionTooltip = false,
		sourceName = '',
		refetch,
		onframe,
		onpollingerror,
		onstreamerror,
	}: Props = $props()

	// For polling, create the query and render the result to an image
	// tag. Then draw the image onto a canvas. Finally, capture the
	// canvas in a media stream
	const img = document.createElement('img')
	const canvas = document.createElement('canvas')
	const canvasCtx = canvas.getContext('2d')

	let vfcID = 0
	let liveStreamStart: DOMHighResTimeStamp | undefined
	let streamClient: StreamClient | undefined

	const pip = usePip()

	// For live streams, set the media stream when there is a new video track.
	const client = useRobotClient(() => partID)

	const fps = useMeasureFps()

	let videoElement = $state.raw<HTMLVideoElement>()
	let isStreamLoading = $state(false)
	let streamError = $state.raw<Error>()
	// A polled frame that could not be decoded, cleared by the next frame that could.
	let frameError = $state.raw<Error>()
	// Until the first frame arrives the video has no size of its own, so it holds the feed's usual ratio.
	let hasFrame = $state(false)
	let contentRect = $state.raw<DOMRect>()
	let hoverTooltipOpen = $state(false)
	let mouseHoverImagePosition = $state({ pctX: 0, pctY: 0, absX: 0, absY: 0 })
	let mouseHoverClientPosition = $state({ x: 0, y: 0 })

	const pollingError = $derived(error ?? frameError)
	const isReportingPollingErrors = $derived(onpollingerror !== undefined)
	const overlayPollingError = $derived(isReportingPollingErrors ? undefined : pollingError)
	// The live stream's error while Live, and the polling query's or the frame decode's otherwise, each stops the stream.
	const stoppingError = $derived(isLive ? streamError : overlayPollingError)
	// One overlay shows the stopping error, unless the host takes the live stream's.
	const lastError = $derived(isLive && onstreamerror ? undefined : stoppingError)
	const overlayWidth = $derived(contentRect ? `${contentRect.width.toString()}px` : undefined)
	const overlayHeight = $derived(contentRect ? `${contentRect.height.toString()}px` : undefined)

	function setMediaStream(mediaStream: MediaStream | null) {
		if (mediaStream) {
			pip?.setStream(cameraPipKey({ partID, resourceName }), mediaStream)
		}

		if (videoElement) {
			// TODO(2025-01-31): Remove these function guards.
			// Sentry has some error traces where "cancelVideoFrameCallback is not a function".
			// Firefox only added this a few versions ago, so this guard can be removed eventually.
			// https://caniuse.com/?search=cancelvideoframecallback
			if (typeof videoElement.cancelVideoFrameCallback === 'function') {
				videoElement.cancelVideoFrameCallback(vfcID)
			}

			if (typeof videoElement.requestVideoFrameCallback === 'function' && mediaStream !== null) {
				vfcID = videoElement.requestVideoFrameCallback((now) => {
					if (liveStreamStart) {
						Sentry.setMeasurement(
							'control.camera.timeToVideoFrame',
							now - liveStreamStart,
							'millisecond'
						)
					}

					isStreamLoading = false
				})
			}

			videoElement.srcObject = mediaStream
		}
	}

	function ontrack(event: RTCTrackEvent) {
		if (liveStreamStart) {
			Sentry.setMeasurement(
				'control.camera.timeToTrack',
				performance.now() - liveStreamStart,
				'millisecond'
			)
		}

		const [eventStream] = event.streams

		if (!eventStream || eventStream.id !== resourceName) {
			return
		}

		setMediaStream(eventStream)
	}

	function drawImage() {
		canvas.width = img.naturalWidth
		canvas.height = img.naturalHeight
		canvasCtx?.drawImage(img, 0, 0)
	}

	async function disableStream() {
		try {
			isStreamLoading = false
			const last = streamClient
			streamClient = undefined
			last?.off('track', ontrack)
			await last?.remove(resourceName)
			liveStreamStart = undefined
		} catch (nextError: unknown) {
			streamError = toError(nextError)
		}
	}

	function updateHasFrame() {
		hasFrame = (videoElement?.videoWidth ?? 0) > 0
	}

	async function startStream(robotClient: RobotClient, name: string, live: boolean) {
		try {
			streamError = undefined
			await disableStream()
			// Don't setMediaStream(null) here or else the PiP thrashes.

			if (live) {
				// Live streams

				isStreamLoading = true
				liveStreamStart = performance.now()
				streamClient = new StreamClient(robotClient)
				streamClient.on('track', ontrack)
				await streamClient.getStream(name)
			} else {
				// Polling

				// Trigger a refetch on initial change.
				await refetch()

				setMediaStream(canvas.captureStream())
			}
		} catch (nextError) {
			streamError = toError(nextError)
		}
	}

	// A polling error on the overlay pauses the stream until it clears. A live stream error stays until the stream's inputs change.
	// A reported polling error is not read here, so it never restarts the stream: the next scheduled poll is the retry.
	$effect(() => {
		const isPollingBlocked = !isLive && overlayPollingError !== undefined
		if (client.current && !isPollingBlocked) {
			void startStream(client.current, resourceName, isLive)
		}
	})

	$effect(() => {
		const report = onpollingerror
		if (!report) return
		report(pollingError)
		return () => {
			report(undefined)
		}
	})

	$effect(() => {
		if (isLive && streamError) onstreamerror?.(streamError)
	})

	$effect(() => {
		return () =>
			untrack(() => {
				disableStream().then(() => {
					pip?.setStream(cameraPipKey({ partID, resourceName }), null)
					setMediaStream(null)
				})
			})
	})

	async function stopStream() {
		await disableStream()
		setMediaStream(null)
	}

	$effect(() => {
		if (stoppingError) {
			void stopStream()
		}
	})

	$effect(() => {
		img.addEventListener('load', drawImage)

		return () => {
			img.removeEventListener('load', drawImage)
		}
	})

	async function decodeFrame(bytes: Uint8Array, mimeType: string) {
		if (mimeType !== VIAM_DEPTH_MIME_TYPE) {
			return new Blob([new Uint8Array(bytes)], { type: mimeType || 'image/jpeg' })
		}

		return encodeViamDepthBlob(bytes)
	}

	// Writes the decode result from the promise, after the effect that started it has returned.
	async function drawFrame(bytes: Uint8Array, mimeType: string, draw: FrameDraw) {
		const blob = await decodeFrame(bytes, mimeType)
		if (draw.isCancelled) return
		if (!blob) {
			frameError = new Error('Failed to decode depth frame: truncated or corrupt buffer')
			return
		}

		frameError = undefined
		draw.objectUrl = URL.createObjectURL(blob)
		img.src = draw.objectUrl
	}

	$effect(() => {
		const matchingImage = pickImageForSource(data?.images, sourceName)
		if (!matchingImage?.image) {
			return
		}

		const draw: FrameDraw = { isCancelled: false }
		void drawFrame(new Uint8Array(matchingImage.image), matchingImage.mimeType, draw)

		return () => {
			draw.isCancelled = true
			if (draw.objectUrl) URL.revokeObjectURL(draw.objectUrl)
		}
	})

	useResizeObserver(
		() => videoElement,
		([entry]) => {
			contentRect = entry.contentRect
		}
	)

	function onmousemove(event: MouseEvent | WheelEvent) {
		if (!videoElement || !showMousePositionTooltip) {
			return
		}

		mouseHoverClientPosition = { x: event.clientX, y: event.clientY }

		const rect = videoElement.getBoundingClientRect()
		// The fit draws the source inside the box at its own scale and offset, so the box fraction alone is not the source pixel.
		const pixel = pixelUnderCursor({
			offsetX: event.clientX - rect.left,
			offsetY: event.clientY - rect.top,
			boxWidth: rect.width,
			boxHeight: rect.height,
			sourceWidth: isLive ? videoElement.videoWidth : img.naturalWidth,
			sourceHeight: isLive ? videoElement.videoHeight : img.naturalHeight,
			objectFit: getComputedStyle(videoElement).objectFit,
		})

		mouseHoverImagePosition = {
			pctX: pixel.fractionX,
			pctY: pixel.fractionY,
			absX: pixel.x,
			absY: pixel.y,
		}
	}

	function onmouseenter() {
		if (showMousePositionTooltip) {
			hoverTooltipOpen = true
		}
	}

	function onmouseleave() {
		hoverTooltipOpen = false
	}

	$effect(() => {
		let id: number | undefined

		function measure(now: DOMHighResTimeStamp, metadata: VideoFrameCallbackMetadata) {
			fps.measure(now)
			onframe?.({ fps: fps.current, width: metadata.width, height: metadata.height })
			id = videoElement?.requestVideoFrameCallback?.(measure)
		}

		id = videoElement?.requestVideoFrameCallback?.(measure)
		return () => id && videoElement?.cancelVideoFrameCallback(id)
	})
</script>

<div class="relative size-full">
	<!-- One overlay merges the live stream error with the polling query's error. -->
	{#if lastError}
		<div
			class="bg-medium/50 absolute inset-0 flex items-center justify-center"
			style:width={overlayWidth}
			style:height={overlayHeight}
		>
			<Section.Error
				class="pb-4"
				error={lastError}
			/>
		</div>
	{:else if isLive ? isStreamLoading : isLoading}
		<div
			class="absolute inset-0"
			style:width={overlayWidth}
			style:height={overlayHeight}
		>
			<Progress
				label="Loading"
				class="absolute inset-x-0 top-0"
			/>
		</div>
	{/if}
	{#if !onframe}
		<div class="badge badge-neutral pointer-events-none absolute bottom-2 left-2 z-10 font-mono">
			{fps.current.toFixed(1)}fps
		</div>
	{/if}
	<video
		bind:this={videoElement}
		aria-label={`${resourceName} stream`}
		class={['block size-full', VIDEO_FIT_CLASSES[fit], !hasFrame && 'aspect-video']}
		muted
		autoplay
		controls={false}
		playsinline
		onloadedmetadata={updateHasFrame}
		onresize={updateHasFrame}
		onemptied={updateHasFrame}
		{onmouseenter}
		{onmouseleave}
		{onmousemove}
		onwheel={onmousemove}
	></video>
</div>

{#if hoverTooltipOpen}
	<div
		class="bg-extralight fixed z-10 rounded-sm border-0 p-1 text-xs"
		style:left="{mouseHoverClientPosition.x + 10}px"
		style:top="{mouseHoverClientPosition.y + 10}px"
		role="tooltip"
		{onmouseenter}
		{onmouseleave}
		{onmousemove}
		onwheel={onmousemove}
	>
		{Math.round(mouseHoverImagePosition.absX)}x{Math.round(mouseHoverImagePosition.absY)}
		<br />
		({formatNumeric(mouseHoverImagePosition.pctX * 100, 1)}%x{formatNumeric(
			mouseHoverImagePosition.pctY * 100,
			1
		)}%)
	</div>
{/if}
