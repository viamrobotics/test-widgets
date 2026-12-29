<!--
@component
Captures one frame from a camera through the vision service on a button press, using `captureAllFromCamera`, and lists what the service returned for it. A Return select picks the image, detections, classifications, object point clouds, and 3D detections to ask for, and starts on the ones `getProperties` reports as supported. The capture is held back until `getProperties` answers, because the request follows those flags. The image has Screenshot and Add to dataset actions. It is a read, so it joins no conflict group. It takes `cameraName`, which fixes the camera and removes the Camera row. It needs a camera for the service to read.
-->
<script
	module
	lang="ts"
>
	const METHOD = 'CaptureAllFromCamera'
	const BUSY_REASON = 'Wait for the capture in flight to finish.'
	const PROPERTIES_REASON = 'Wait for GetProperties to answer.'
</script>

<script lang="ts">
	import type { MediaFrameCapture } from '#lib/components/MediaFrame/media-frame-capture.js'
	import type { PixelSize } from '#lib/components/pixel-size.js'

	import { mdiPlayCircleOutline } from '@mdi/js'
	import { MultiSelect } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'
	import { VisionClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import { useAddToDatasetAction } from '#lib/add-image-to-dataset.js'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { MediaFrame } from '#lib/components/MediaFrame/index.js'
	import ReadingsList from '#lib/components/ReadingsList.svelte'
	import { Section } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { createCameraChoice } from './camera-choice.svelte'
	import CameraSelect from './CameraSelect.svelte'
	import {
		classificationsFlag,
		detections3dFlag,
		detectionsFlag,
		imageFlag,
		objectPointCloudsFlag,
		type ReturnFlag,
		returnFlags,
	} from './capture-all-from-camera.ts'
	import ClassificationList from './ClassificationList.svelte'
	import Detection3dList from './Detection3dList.svelte'
	import DetectionList from './DetectionList.svelte'
	import ObjectList from './ObjectList.svelte'

	interface Props {
		partID: string
		resourceName: string
		/** The camera to read. Set, the widget draws no `Camera` row, and `''` is the service's default camera. */
		// Set, the widget draws no Camera row. An empty string is the service's default camera.
		cameraName?: string
	}

	const { partID, resourceName, cameraName }: Props = $props()

	const choice = createCameraChoice(() => partID)

	const client = createResourceClient(
		VisionClient,
		() => partID,
		() => resourceName
	)

	const propertiesQuery = createResourceQuery(client, 'getProperties')

	function isUnsupported(flag: ReturnFlag) {
		return flag.isSupported(propertiesQuery.data) === false
	}

	function isOffered(value: string) {
		for (const flag of returnFlags) {
			if (flag.value === value && !isUnsupported(flag)) return true
		}

		return false
	}

	// The user's own pick. Until there is one, every flag GetProperties reports supported is on.
	let pickedFlags = $state<string[]>()
	let hasLastCaptureFailed = $state(false)
	let naturalSize = $state<PixelSize>()

	const activeCameraName = $derived(cameraName ?? choice.cameraName)

	const returnItems = $derived(
		returnFlags.map((flag) => ({
			value: flag.value,
			label: flag.label,
			disabled: isUnsupported(flag),
		}))
	)

	const defaultFlags = $derived(
		returnFlags
			.filter((flag) => flag.isSupported(propertiesQuery.data) === true)
			.map((flag) => flag.value)
	)

	const selectedFlags = $derived((pickedFlags ?? defaultFlags).filter((value) => isOffered(value)))

	function isReturning(flag: ReturnFlag) {
		return selectedFlags.includes(flag.value)
	}

	const captureQuery = createResourceQuery(
		client,
		'captureAllFromCamera',
		(): Parameters<VisionClient['captureAllFromCamera']> => [
			activeCameraName,
			{
				returnImage: isReturning(imageFlag),
				returnDetections: isReturning(detectionsFlag),
				returnClassifications: isReturning(classificationsFlag),
				returnObjectPointClouds: isReturning(objectPointCloudsFlag),
				returnDetections3d: isReturning(detections3dFlag),
			},
		],
		{ enabled: false }
	)

	// The button stays focusable while it is held back, so a press then is dropped here.
	async function capture() {
		if (blockedReason) return
		hasLastCaptureFailed = false
		const { error } = await captureQuery.refetch()
		hasLastCaptureFailed = Boolean(error)
	}

	function onload(event: Event) {
		if (!(event.currentTarget instanceof HTMLImageElement)) return
		naturalSize = {
			width: event.currentTarget.naturalWidth,
			height: event.currentTarget.naturalHeight,
		}
	}

	// The response's own bytes, so Screenshot and Add to dataset keep its format and resolution.
	async function captureImage(): Promise<MediaFrameCapture> {
		if (!image) throw new Error('No image has been captured yet')
		return { binaryData: image.image, mimeType: image.mimeType }
	}

	const readAddToDatasetAction = useAddToDatasetAction(() => ({
		partID,
		cameraName: capturedCameraName,
		methodName: 'captureAllFromCamera',
	}))

	// The capture arguments follow the flags GetProperties reports, so a capture sent before it
	// settles would be dropped when the query key moves.
	const blockedReason = $derived.by(() => {
		if (captureQuery.isFetching) return BUSY_REASON
		return propertiesQuery.isSuccess || propertiesQuery.isError ? undefined : PROPERTIES_REASON
	})

	const statusText = $derived.by(() => {
		if (captureQuery.isFetching) return 'Capturing.'
		return hasLastCaptureFailed ? 'Capture failed' : ''
	})

	const extra = $derived.by((): Record<string, unknown> | undefined => {
		const json = captureQuery.data?.extra?.toJson()
		return json !== null && typeof json === 'object' && !Array.isArray(json) ? json : undefined
	})

	const image = $derived(captureQuery.data?.image)

	const imageUrl = $derived(
		image
			? URL.createObjectURL(new Blob([new Uint8Array(image.image)], { type: image.mimeType }))
			: ''
	)

	const aspectRatio = $derived(
		naturalSize ? `${naturalSize.width.toString()} / ${naturalSize.height.toString()}` : undefined
	)

	// `Default camera` sends an empty name, and the service resolves it to its own default camera.
	const capturedCameraName = $derived(
		activeCameraName || (propertiesQuery.data?.defaultCamera ?? '')
	)

	const addToDataset = $derived.by(() => {
		const action = readAddToDatasetAction()
		if (!action) return undefined
		return { ...action, captureFrame: captureImage }
	})

	$effect(() => {
		const url = imageUrl
		return () => {
			URL.revokeObjectURL(url)
		}
	})
</script>

{#snippet listHeading(text: string)}
	<h4 class="text-default text-xs font-semibold">{text}</h4>
{/snippet}

<ApiSection
	class="grow flex-col gap-2"
	method={METHOD}
	api={ResourceTriplets.Vision}
	queries={[propertiesQuery, captureQuery]}
>
	<div class="flex flex-col gap-2">
		<div class="field-grid gap-y-2">
			{#if cameraName === undefined}
				<CameraSelect {choice} />
			{/if}

			<MultiSelect
				bind:value={() => selectedFlags, (next) => (pickedFlags = next)}
				label="Return"
				items={returnItems}
				placeholder="None"
			/>
		</div>

		<div class="flex items-center gap-2">
			<div class="min-w-0 flex-1">
				<StatusLine
					text={statusText}
					isFailure={!captureQuery.isFetching && hasLastCaptureFailed}
				/>
			</div>
			<HeldBack reason={blockedReason}>
				{#snippet children(heldBack)}
					<button
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={capture}
					>
						<Icon
							icon={mdiPlayCircleOutline}
							size="sm"
						/>
						Capture
					</button>
				{/snippet}
			</HeldBack>
		</div>
	</div>

	{#if image}
		<MediaFrame
			label={METHOD}
			{aspectRatio}
		>
			{#snippet media()}
				<img
					class="block h-full w-full object-contain"
					src={imageUrl}
					alt="Captured from {capturedCameraName || 'the default camera'}"
					{onload}
				/>
			{/snippet}
			<MediaFrame.Actions>
				<MediaFrame.Screenshot captureFrame={captureImage} />
				{#if addToDataset}
					<MediaFrame.AddToDataset {addToDataset} />
				{/if}
			</MediaFrame.Actions>
		</MediaFrame>
	{/if}

	<div class="flex flex-col gap-2">
		{#if !isUnsupported(detectionsFlag)}
			{@const detections = captureQuery.data?.detections ?? []}
			{#if detections.length > 0}
				{@render listHeading('Detections')}
			{/if}
			<DetectionList {detections} />
		{/if}

		{#if !isUnsupported(classificationsFlag)}
			{@const classifications = captureQuery.data?.classifications ?? []}
			{#if classifications.length > 0}
				{@render listHeading('Classifications')}
			{/if}
			<ClassificationList {classifications} />
		{/if}

		{#if !isUnsupported(objectPointCloudsFlag)}
			{@const objects = captureQuery.data?.objectPointClouds ?? []}
			{#if objects.length > 0}
				{@render listHeading('Objects')}
			{/if}
			<ObjectList
				{objects}
				withPreview
			/>
		{/if}

		{#if !isUnsupported(detections3dFlag)}
			{@const detections3d = captureQuery.data?.detections3d ?? []}
			{#if detections3d.length > 0}
				{@render listHeading('3D detections')}
			{/if}
			<Detection3dList detections={detections3d} />
		{/if}

		{#if extra}
			{@render listHeading('Extra')}
			<ReadingsList
				data={extra}
				showCopy={false}
			/>
		{/if}

		{#if captureQuery.data === undefined}
			<Section.Text>Press Capture to read the camera</Section.Text>
		{/if}
	</div>
</ApiSection>
