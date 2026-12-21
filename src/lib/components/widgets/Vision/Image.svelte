<script
	module
	lang="ts"
>
	// Tailwind's @2xl container width: the legend starts open from it and collapsed below it.
	const LEGEND_OPEN_WIDTH_PX = 672
</script>

<script lang="ts">
	import type { cameraApi, Classification, Detection } from '@viamrobotics/sdk'
	import type {
		MediaFrameAddToDataset,
		MediaFrameCapture,
		MediaFramePictureInPicture,
	} from '#lib/components/MediaFrame/media-frame-capture.js'
	import type { PixelSize } from '#lib/components/pixel-size.js'
	import type { Snippet } from 'svelte'

	import { Canvas } from '@threlte/core'
	import { Folder, Panel } from '@viamrobotics/prime-controls'
	import { Progress } from '@viamrobotics/prime-ui'
	import { MediaFrame } from '#lib/components/MediaFrame/index.js'
	import { useMeasureFps } from '#lib/fps.svelte.js'
	import { provideFontFamilies } from 'threlte-uikit'

	import { provideDetections } from './context.svelte'
	import { drawDetectionBoxes } from './draw-detection-boxes'
	import Legend from './Legend.svelte'
	import { measureImageSize, type Size } from './measure-image-size'
	import { loadPublicSansFont } from './public-sans-font'
	import Scene from './Scene.svelte'

	interface Props {
		/** Names the frame, such as the section's method. */
		label: string
		detectionsSupported: boolean
		classificationsSupported: boolean
		/** With `onstart`, `false` shows the frame's splash. */
		running: boolean
		/** Names the raw frame's stream in the pip context. */
		pictureInPictureKey: string
		data?: {
			detections: Detection[]
			image: ({ image: Uint8Array } & Omit<cameraApi.Image, 'image'>) | undefined
			classifications: Classification[]
		}
		/** Bind it to show the frame's `Start feed automatically` checkbox. */
		startAutomatically?: boolean
		addToDataset?: MediaFrameAddToDataset
		onstart: () => void
		/** Picks the camera. Drawn first in the frame's options panel. */
		source?: Snippet
		/** The host's controls, after the frame's options. */
		children?: Snippet
	}

	let {
		label,
		data,
		detectionsSupported,
		classificationsSupported,
		running,
		onstart,
		startAutomatically = $bindable(),
		pictureInPictureKey,
		addToDataset,
		source,
		children,
	}: Props = $props()

	const img = document.createElement('img')

	const pictureInPictureCanvas = document.createElement('canvas')
	let pictureInPictureStream: MediaStream | undefined

	const fps = useMeasureFps()

	let naturalSize = $state<PixelSize>()
	let containerWidth = $state(0)
	let legendOverride = $state.raw<{ for: typeof legendKey; isOpen: boolean }>()

	const src = $derived(resolveImageSrc(data?.image?.image))

	const isWide = $derived(containerWidth >= LEGEND_OPEN_WIDTH_PX)

	// Follows the breakpoint, and a person's toggle holds until the width crosses it again.
	const legendKey = $derived({ isWide })
	const isLegendOpen = $derived(legendOverride?.for === legendKey ? legendOverride.isOpen : isWide)

	// The frame's media box spans its width at the image's ratio, so the boxes scale by the same factor.
	const size = $derived.by((): Size | undefined => {
		if (!naturalSize || naturalSize.width === 0 || naturalSize.height === 0) return undefined
		if (containerWidth === 0) return undefined
		return measureImageSize(img, {
			maxWidth: containerWidth,
			maxHeight: (containerWidth * naturalSize.height) / naturalSize.width,
		})
	})

	const aspectRatio = $derived(
		naturalSize ? `${naturalSize.width.toString()} / ${naturalSize.height.toString()}` : undefined
	)

	// Picture-in-picture plays the raw frame. The boxes stay in the widget.
	const pictureInPicture = $derived<MediaFramePictureInPicture>({
		key: pictureInPictureKey,
		stream: () => {
			pictureInPictureStream ??= pictureInPictureCanvas.captureStream()
			drawPictureInPictureFrame()
			return pictureInPictureStream
		},
	})

	const detections = provideDetections(() => data?.detections ?? [])

	function drawPictureInPictureFrame() {
		if (!pictureInPictureStream || img.naturalWidth === 0) return
		pictureInPictureCanvas.width = img.naturalWidth
		pictureInPictureCanvas.height = img.naturalHeight
		pictureInPictureCanvas.getContext('2d')?.drawImage(img, 0, 0)
	}

	// Each frame arrives as a new source, so a load is one frame for the fps badge.
	function onload() {
		fps.measure()
		naturalSize = { width: img.naturalWidth, height: img.naturalHeight }
		drawPictureInPictureFrame()
	}

	$effect(() => {
		img.addEventListener('load', onload)
		return () => img.removeEventListener('load', onload)
	})

	$effect(() => () => {
		for (const track of pictureInPictureStream?.getTracks() ?? []) track.stop()
	})

	function resolveImageSrc(image: string | Uint8Array | undefined) {
		if (typeof image === 'string') {
			return `data:image/jpeg;base64,${image}`
		} else if (image !== undefined) {
			return URL.createObjectURL(new Blob([new Uint8Array(image)], { type: 'image/jpeg' }))
		}

		return ''
	}

	// The hidden element decodes each frame for its natural size, the screenshot, and picture-in-picture.
	$effect.pre(() => {
		const frameSrc = src
		img.src = frameSrc
		return () => {
			if (frameSrc.startsWith('blob:')) URL.revokeObjectURL(frameSrc)
		}
	})

	provideFontFamilies({
		publicSans: {
			light: loadPublicSansFont(),
			medium: loadPublicSansFont(),
			'extra-light': loadPublicSansFont(),
		},
	})

	async function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
		const blob = await new Promise<Blob | null>((resolve) => {
			canvas.toBlob(resolve, 'image/png')
		})

		if (!blob) throw new Error('The screenshot could not be encoded')
		return blob
	}

	function isDetectionActive(detection: { id: string }) {
		return detections.selected === detection.id || detections.hovered.has(detection.id)
	}

	// What is on screen, the frame with its boxes, at the frame's own resolution.
	async function captureFrame(): Promise<MediaFrameCapture> {
		if (img.naturalWidth === 0 || !size) throw new Error('No frame has been captured yet')
		const canvas = document.createElement('canvas')
		canvas.width = img.naturalWidth
		canvas.height = img.naturalHeight
		const context = canvas.getContext('2d')
		if (!context) throw new Error('The screenshot canvas has no 2D context')
		context.drawImage(img, 0, 0)
		drawDetectionBoxes(context, detections.current, {
			isActive: isDetectionActive,
			factor: size.factor,
		})

		const blob = await canvasToPng(canvas)
		return { binaryData: new Uint8Array(await blob.arrayBuffer()), mimeType: 'image/png' }
	}
</script>

{#snippet media()}
	<div
		bind:clientWidth={containerWidth}
		class="flex size-full items-center justify-center"
	>
		{#if size}
			<div
				class="relative max-w-full shrink-0 overflow-hidden"
				style:width={`${size.width.toString()}px`}
				style:height={`${size.height.toString()}px`}
			>
				<img
					class="absolute top-0 left-0 size-full"
					alt=""
					{src}
				/>
				<Canvas>
					<Scene factor={size.factor} />
				</Canvas>
			</div>
		{:else}
			<div class="bg-light grid size-full place-content-center">
				<Progress
					label="Loading image"
					class="w-48"
				/>
			</div>
		{/if}
	</div>
{/snippet}

{#snippet legend()}
	<div
		class={[
			'absolute top-1 right-1 z-10 flex max-h-full max-w-full flex-col',
			isLegendOpen && 'w-55',
		]}
	>
		<Panel
			aria-label="Legend overlay"
			class="min-h-0 overflow-auto"
		>
			<Folder
				bind:open={
					() => isLegendOpen,
					(open) => {
						legendOverride = { for: legendKey, isOpen: open }
					}
				}
				title="Legend"
			>
				<Legend
					classifications={data?.classifications}
					{detectionsSupported}
					{classificationsSupported}
				/>
			</Folder>
		</Panel>
	</div>
{/snippet}

<MediaFrame
	{label}
	{media}
	{aspectRatio}
	overlay={size ? legend : undefined}
	{running}
	fps={size ? fps.current : undefined}
	{source}
	{onstart}
>
	<MediaFrame.Actions>
		<MediaFrame.Screenshot {captureFrame} />
		<MediaFrame.PictureInPicture {pictureInPicture} />
		{#if addToDataset}
			<MediaFrame.AddToDataset {addToDataset} />
		{/if}
	</MediaFrame.Actions>
	{#if startAutomatically !== undefined}
		<MediaFrame.Options>
			<MediaFrame.StartAutomatically
				bind:checked={
					() => startAutomatically ?? false,
					(checked) => {
						startAutomatically = checked
					}
				}
			/>
		</MediaFrame.Options>
	{/if}
	{@render children?.()}
</MediaFrame>
