<!--
@component
Fetches images from the camera and previews each one with its source name, MIME type, and capture time, using `getImages`, with an optional list of source names to filter by. The fetch runs only on the button press, and a press during a fetch is dropped. Each frame can be added to a dataset. It is a read, so it joins no conflict group. It takes no config props.
-->
<script
	module
	lang="ts"
>
	const SOURCES_PLACEHOLDER = 'color, depth'
	const SOURCES_HINT = 'Source names, separated by commas. Leave empty to get every source.'
	const BUSY_REASON = 'Wait for the images in flight to finish.'
	const NAME_SEPARATOR = ','
</script>

<script lang="ts">
	import type { MediaFrameAddToDataset } from '#lib/components/MediaFrame/media-frame-capture.js'

	import { TextField } from '@viamrobotics/prime-controls'
	import { CameraClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import { useAddToDatasetAction } from '#lib/add-image-to-dataset.js'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { MediaFrame } from '#lib/components/MediaFrame/index.js'
	import { MISSING_VALUE } from '#lib/components/missing-value.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { DEFAULT_ASPECT_RATIO } from './camera-aspect-ratio'
	import { encodeViamDepthBlob, VIAM_DEPTH_MIME_TYPE } from './decode-viam-depth'
	import { depthPreviewFor } from './depth-preview'
	import { type GetImagesResponse } from './get-images-response'
	import { type ImageFrame } from './get-images-widget'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		CameraClient,
		() => partID,
		() => resourceName
	)

	let previewUrls: string[] = []

	const readAddToDatasetAction = useAddToDatasetAction(() => ({
		partID,
		cameraName: resourceName,
		methodName: 'getImages',
	}))

	let sourceNamesText = $state('')
	let frames = $state.raw<ImageFrame[] | undefined>(undefined)
	let aspectRatios = $state<Record<number, string>>({})
	let isGettingImages = $state(false)
	let hasLastFetchFailed = $state(false)

	const filterSourceNames = $derived(
		sourceNamesText
			.split(NAME_SEPARATOR)
			.map((name) => name.trim())
			.filter((name) => name !== '')
	)

	const filterArgs = $derived.by(
		(): Parameters<CameraClient['getImages']> =>
			filterSourceNames.length === 0 ? [] : [filterSourceNames]
	)

	const statusText = $derived.by(() => {
		if (isGettingImages) return 'Getting images.'
		return hasLastFetchFailed ? 'Get images failed' : ''
	})

	// A read the user asks for, so it is a mutation. A query would share its errors and loading with a live view.
	const imagesMutation = createResourceMutation(client, 'getImages')

	$effect(() => revokePreviews)

	function pad(value: number) {
		return String(value).padStart(2, '0')
	}

	// The SDK fills a missing capture time with an epoch Timestamp, which is no capture time.
	function formatCaptureTime(date: Date | undefined) {
		if (date === undefined || date.getTime() === 0) return MISSING_VALUE
		const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
		return `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
	}

	async function previewBlobFor(bytes: Uint8Array, mimeType: string) {
		if (mimeType === VIAM_DEPTH_MIME_TYPE) return encodeViamDepthBlob(bytes)
		return new Blob([new Uint8Array(bytes)], { type: mimeType })
	}

	function revokePreviews() {
		for (const url of previewUrls) URL.revokeObjectURL(url)
		previewUrls = []
	}

	function toFrames(response: GetImagesResponse) {
		return Promise.all(
			response.images.map(async (image): Promise<ImageFrame> => {
				const bytes = new Uint8Array(image.image)
				const blob = await previewBlobFor(bytes, image.mimeType)
				const previewUrl = blob ? URL.createObjectURL(blob) : undefined
				return {
					sourceName: image.sourceName,
					mimeType: image.mimeType,
					bytes,
					previewUrl,
					capturedAt: formatCaptureTime(response.metadata?.capturedAt?.toDate()),
				}
			})
		)
	}

	async function showImages(data: GetImagesResponse) {
		const next = await toFrames(data)
		revokePreviews()
		previewUrls = next.flatMap((frame) => (frame.previewUrl ? [frame.previewUrl] : []))
		aspectRatios = {}
		frames = next
	}

	// The button stays focusable while a fetch is in flight, so a press then is dropped here.
	async function fetchImages() {
		if (isGettingImages) return
		isGettingImages = true
		hasLastFetchFailed = false
		try {
			await showImages(await imagesMutation.mutateAsync(filterArgs))
		} catch {
			// The mutation's error reaches the section's indicator.
			hasLastFetchFailed = true
		} finally {
			isGettingImages = false
		}
	}

	function metadataLine(frame: ImageFrame) {
		return [
			frame.sourceName || MISSING_VALUE,
			frame.mimeType || MISSING_VALUE,
			frame.capturedAt,
		].join(' · ')
	}

	function addToDatasetFor(frame: ImageFrame): MediaFrameAddToDataset | undefined {
		const action = readAddToDatasetAction()
		if (!action) return undefined
		return {
			...action,
			captureFrame: async () => ({
				binaryData: frame.bytes,
				mimeType: frame.mimeType,
				preview: await depthPreviewFor(frame.bytes, frame.mimeType),
			}),
		}
	}

	function captureFor(frame: ImageFrame) {
		return () => Promise.resolve({ binaryData: frame.bytes, mimeType: frame.mimeType })
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetImages"
	api={ResourceTriplets.Camera}
	mutations={[imagesMutation]}
>
	<div class="flex flex-col gap-2">
		<TextField
			bind:value={sourceNamesText}
			label="Sources"
			hint={SOURCES_HINT}
			placeholder={SOURCES_PLACEHOLDER}
		/>
		<div class="flex items-center gap-2">
			<div class="min-w-0 flex-1">
				<StatusLine
					text={statusText}
					isFailure={hasLastFetchFailed}
				/>
			</div>
			<HeldBack reason={isGettingImages ? BUSY_REASON : undefined}>
				{#snippet children(heldBack)}
					<button
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={fetchImages}
					>
						{#if isGettingImages}
							<span
								class="progress-dots"
								aria-hidden="true"
							></span>
						{/if}
						Get images
					</button>
				{/snippet}
			</HeldBack>
		</div>
	</div>

	{#if frames === undefined}
		<p class="text-subtle-2 text-xs">No images yet. Press Get images to fetch them.</p>
	{:else}
		{#each frames as frame, index (index)}
			{@const addToDataset = addToDatasetFor(frame)}
			{#snippet media()}
				{#if frame.previewUrl}
					<img
						class="size-full object-contain"
						src={frame.previewUrl}
						alt={`${frame.sourceName || resourceName} image`}
						onload={(event) => {
							const image = event.currentTarget
							if (!(image instanceof HTMLImageElement)) return
							const { naturalWidth, naturalHeight } = image
							if (naturalWidth > 0 && naturalHeight > 0) {
								aspectRatios[index] = `${naturalWidth} / ${naturalHeight}`
							}
						}}
					/>
				{:else}
					<p class="text-subtle-2 p-2 text-xs">This image cannot be previewed</p>
				{/if}
			{/snippet}
			<div class="flex flex-col gap-2">
				<MediaFrame
					label={`GetImages ${frame.sourceName || resourceName}`}
					aspectRatio={aspectRatios[index] ?? DEFAULT_ASPECT_RATIO}
					{media}
				>
					<MediaFrame.Actions>
						<MediaFrame.Screenshot captureFrame={captureFor(frame)} />
						{#if addToDataset}
							<MediaFrame.AddToDataset {addToDataset} />
						{/if}
					</MediaFrame.Actions>
				</MediaFrame>
				<p class="text-subtle-2 text-xs">{metadataLine(frame)}</p>
			</div>
		{/each}
	{/if}
</ApiSection>
