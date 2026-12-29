<!--
@component
The continuous view of a camera, as a live or polling feed, using `getImages`, `getPointCloud`, and `getProperties`, and the stream client for the live feed and its resolution. An options button over the feed opens a panel with the source, the Screenshot, Picture-in-picture, and Add to dataset actions, the fit, a Display as 360° or Display as panorama checkbox for a frame tagged that way, the stream resolution, and the refresh rate. Under the feed, a Mode toggle switches to the point cloud for a camera that reports point cloud support. For the stream alone, with no section and no controls, use `CameraStream`. It is a read, so it joins no conflict group, and the Resolution row drops a press while its own call is in flight. It needs a `WidgetsProvider` for the Picture-in-picture player, and it takes the optional `autoplay`, `widthPx`, `heightPx`, and `defaultFit` props.
-->
<script
	module
	lang="ts"
>
	// GetPointCloud returns a large payload, so it never polls faster than once a second.
	const POINT_CLOUD_MIN_INTERVAL_MS = 1000

	const IMAGE_MODE = 'image'
	const POINT_CLOUD_MODE = 'point-cloud'
	const IMAGE_MODE_LABEL = 'Image'
	const POINT_CLOUD_MODE_LABEL = 'Point cloud'
	const MODE_ITEMS = [
		{ value: IMAGE_MODE, label: IMAGE_MODE_LABEL },
		{ value: POINT_CLOUD_MODE, label: POINT_CLOUD_MODE_LABEL },
	]
</script>

<script lang="ts">
	import type {
		MediaFrameAddToDataset,
		MediaFrameCapture,
		MediaFramePictureInPicture,
	} from '#lib/components/MediaFrame/media-frame-capture.js'

	import { Canvas } from '@threlte/core'
	import { Checkbox, Select, ToggleButtons } from '@viamrobotics/prime-controls'
	import { Progress } from '@viamrobotics/prime-ui'
	import { CameraClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import { useAddToDatasetAction } from '#lib/add-image-to-dataset.js'
	import ConnectionStatus from '#lib/components/ConnectionStatus.svelte'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import { MediaFrame } from '#lib/components/MediaFrame/index.js'
	import { CANVAS_FITS, MEDIA_FITS, type MediaFit } from '#lib/components/MediaFrame/media-fit.js'
	import { createMediaFit } from '#lib/components/MediaFrame/media-fit.svelte.js'
	import { createStartGate } from '#lib/components/MediaFrame/start-gate.svelte.js'
	import {
		createRefetchIntervalStore,
		RefetchIntervals,
	} from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { useSectionErrors } from '#lib/components/Section/index.js'
	import { cameraPipKey, usePip } from '#lib/pip/context.svelte.js'
	import { untrack } from 'svelte'

	import PCDWidget from '../PCD/PCDWidget.svelte'
	import { DEFAULT_ASPECT_RATIO } from './camera-aspect-ratio'
	import { type SourceListing } from './camera-controls'
	import { captureVideoFrame } from './capture-video-frame'
	import { collectSourceNames } from './collect-source-names'
	import { computePanoCoverageFromXmp } from './compute-pano-coverage-from-xmp'
	import { encodeViamDepthBlob, VIAM_DEPTH_MIME_TYPE } from './decode-viam-depth'
	import { depthPreviewFor } from './depth-preview'
	import { findXmpJsonInImageBytes, type XmpJson } from './find-xmp-json-in-image'
	import { type GetImagesResponse } from './get-images-response'
	import { type VideoFrameInfo } from './live-or-polling-video'
	import LiveOrPollingVideo from './LiveOrPollingVideo.svelte'
	import LiveThreeSixtyCameraView from './LiveThreeSixtyCameraView.svelte'
	import { pickImageForSource } from './pick-image-for-source'
	import SectionErrorReporterReset from './SectionErrorReporterReset.svelte'
	import { sourceNamesArgs } from './source-names-args'
	import StreamResolutionRow from './StreamResolutionRow.svelte'
	import ThreeSixtyCameraView from './ThreeSixtyCameraView.svelte'

	interface Props {
		partID: string
		resourceName: string
		/** Start the feed on mount even when "Start feed automatically" is off, e.g. the user just expanded the card. */
		autoplay?: boolean
		/**
		 * The camera's configured frame width, such as webcam `width_px`. With `heightPx`, it sets the
		 * feed's ratio until the first frame reports its own size. Ignored unless above 0.
		 */
		widthPx?: number
		/** The camera's configured frame height, such as webcam `height_px`. See `widthPx`. */
		heightPx?: number
		/** Seeds Image mode's Fit until the person picks one. A value that is not a fit is ignored. */
		defaultFit?: MediaFit
	}

	const { partID, resourceName, autoplay = false, widthPx, heightPx, defaultFit }: Props = $props()

	const id = $props.id()
	const sourceLabelId = `${id}-source`

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'camera'
	)

	const pointCloudRefetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'camera-point-cloud'
	)

	const feedStart = createStartGate(
		() => `camera-wait-to-start-feed/${partID}/${resourceName}`,
		false
	)

	const pointCloudStart = createStartGate(
		() => `camera-wait-to-start-point-cloud/${partID}/${resourceName}`,
		true
	)

	// Read once on purpose: mounting with autoplay is the same override as pressing
	// "Start feed", so later prop changes do not restart the feed.
	if (untrack(() => autoplay)) feedStart.start()

	const client = createResourceClient(
		CameraClient,
		() => partID,
		() => resourceName
	)

	// Read once on mount: the Mode toggle shows only for a camera that reports point cloud support.
	const propertiesQuery = createResourceQuery(client, 'getProperties', () => ({
		refetchInterval: false,
	}))

	const imageFit = createMediaFit(() => `camera-media-fit/${partID}/${resourceName}`, {
		get defaultFit() {
			return defaultFit
		},
		fits: MEDIA_FITS,
	})

	const pointCloudFit = createMediaFit(() => `camera-point-cloud-fit/${partID}/${resourceName}`, {
		fits: CANVAS_FITS,
	})

	// The first response lists every source. Once one is selected, responses hold only it, so the list is kept.
	let knownSourceNames: string[] = []

	// The frame's Screenshot, Picture-in-picture, and Add to dataset report their own failures here.
	// The feed reports a failed poll through `onpollingerror`, so GetImages is not one of the queries.
	const sectionErrors = useSectionErrors(() => ({ queries: modeQueries }))

	const pip = usePip()

	const readAddToDatasetAction = useAddToDatasetAction(() => ({
		partID,
		cameraName: resourceName,
		methodName: 'getImages',
	}))

	const readPointCloudDatasetAction = useAddToDatasetAction(() => ({
		partID,
		cameraName: resourceName,
		methodName: 'getPointCloud',
	}))

	// A dropped Live stream, held for the indicator until the next Start feed.
	let liveStreamError = $state<Error>()

	let mode = $state(IMAGE_MODE)

	let pickedSource = $state<string>()
	let displayAs360 = $state(false)
	let showMousePositionTooltip = $state(false)

	// The feed's query filters by the selected source, which defaults from the query's own first response.
	// The query reaches the source list through this reference, since the query is built after the list.
	let feedListing = $state.raw<SourceListing>()

	let feedPollingError = $state<Error>()

	let feedFps = $state<number>()
	let reportedAspectRatio = $state<string>()

	let modeGroup = $state<HTMLElement>()

	const isPlaying = $derived(feedStart.isRunning)
	const isPointCloudRunning = $derived(pointCloudStart.isRunning)

	const supportsPointCloud = $derived(propertiesQuery.data?.supportsPcd === true)
	const isPointCloudMode = $derived(supportsPointCloud && mode === POINT_CLOUD_MODE)

	const modeLabel = $derived(isPointCloudMode ? POINT_CLOUD_MODE_LABEL : IMAGE_MODE_LABEL)

	const activeFit = $derived(isPointCloudMode ? pointCloudFit : imageFit)
	// Every fit but Keep ratio fills the height the host gives the control, so the section passes that height down.
	const isFillingHeight = $derived(activeFit.current !== 'keep-ratio')

	const isLive = $derived(refetchInterval.current === RefetchIntervals.LIVE)
	const isFeedActive = $derived(isPlaying && !isPointCloudMode)
	const isShowingVideo = $derived(isPlaying && !displayAs360)

	const sourceNames = $derived.by(() => {
		if (knownSourceNames.length === 0) {
			knownSourceNames = collectSourceNames(feedListing?.data?.images ?? [])
		}

		return knownSourceNames
	})

	const selectedSource = $derived(pickedSource ?? sourceNames[0] ?? '')
	const sourceItems = $derived(sourceNames.map((name) => ({ value: name, label: name })))

	const imageQuery = createResourceQuery(
		client,
		'getImages',
		() => sourceNamesArgs(selectedSource),
		() => ({
			enabled: isFeedActive && !isLive,
			refetchInterval: refetchInterval.current,
		})
	)

	// The live WebRTC stream carries no XMP, so when live we fetch a single frame
	// to learn the GPano crop geometry needed to render the stream on the right band.
	const liveCoverageProbe = createResourceQuery(
		client,
		'getImages',
		() => sourceNamesArgs(selectedSource),
		() => ({
			enabled: isFeedActive && isLive,
			refetchInterval: false,
		})
	)

	const xmpJson = $derived.by((): XmpJson | null => {
		const imageRecord = isLive ? liveCoverageProbe.data?.images?.[0] : imageQuery.data?.images?.[0]
		const image = imageRecord?.image
		if (!image) {
			return null
		}

		return findXmpJsonInImageBytes(new Uint8Array(image), imageRecord.mimeType)
	})

	// Covers both the full-sphere `viam:equirectangular` tag and GPano
	// (Google Photo Sphere) cropped-area metadata. Non-null means the image
	// can be rendered on a viewing sphere.
	const panoCoverage = $derived.by(() => computePanoCoverageFromXmp(xmpJson))
	// A GPano frame is a partial band, not a full 360° sphere.
	const panoToggleLabel = $derived(
		panoCoverage?.kind === 'gpano' ? 'Display as panorama' : 'Display as 360°'
	)

	const pointCloudInterval = $derived.by(() => {
		const interval = pointCloudRefetchInterval.current
		if (typeof interval !== 'number') return interval
		return Math.max(interval, POINT_CLOUD_MIN_INTERVAL_MS)
	})

	const pointcloudQuery = createResourceQuery(client, 'getPointCloud', () => ({
		enabled: isPointCloudRunning && isPointCloudMode,
		refetchInterval: pointCloudInterval,
	}))

	// A separate, disabled query for the one capture that cannot copy what is on screen: the live 360 view.
	const exportScreenshotQuery = createResourceQuery(
		client,
		'getImages',
		() => sourceNamesArgs(selectedSource),
		{
			enabled: false,
			refetchInterval: false,
		}
	)

	const modeQueries = $derived(
		isPointCloudMode ? [propertiesQuery, pointcloudQuery] : [propertiesQuery]
	)

	// No stream of its own: pip plays the one `LiveOrPollingVideo` registers under the camera's key.
	const pictureInPicture = $derived<MediaFramePictureInPicture>({
		key: cameraPipKey({ partID, resourceName }),
		camera: { partID, resourceName },
	})

	const configuredAspectRatio = $derived.by(() => {
		if (!isFrameSize(widthPx) || !isFrameSize(heightPx)) return DEFAULT_ASPECT_RATIO
		return `${widthPx} / ${heightPx}`
	})

	const feedAspectRatio = $derived(reportedAspectRatio ?? configuredAspectRatio)

	const frameAspectRatio = $derived(displayAs360 ? DEFAULT_ASPECT_RATIO : feedAspectRatio)
	const frameFps = $derived(isShowingVideo ? feedFps : undefined)

	const addToDataset = $derived.by((): MediaFrameAddToDataset | undefined => {
		const action = readAddToDatasetAction()
		if (!action) return undefined
		return { ...action, captureFrame: captureForDataset }
	})

	feedListing = imageQuery

	$effect(() =>
		// Registering writes the section's error set, so it must not subscribe this effect to it.
		untrack(() => {
			const removePollingError = sectionErrors.report(() => feedPollingError ?? null)
			const removeStreamError = sectionErrors.report(() => liveStreamError ?? null)
			return () => {
				removePollingError()
				removeStreamError()
			}
		})
	)

	$effect(() => {
		if (pip.key === pictureInPicture.key) {
			pip.setRate(refetchInterval.current)
		}
	})

	function startFeed() {
		liveStreamError = undefined
		feedStart.start()
	}

	function selectSource(next: string | undefined) {
		pickedSource = next
	}

	function reportFeedPollingError(error: Error | undefined) {
		feedPollingError = error
	}

	// A dropped Live stream returns the splash, so a retry is one press of Start feed.
	function stopFeedOnStreamError(error: Error) {
		liveStreamError = error
		feedStart.stop()
	}

	function isFrameSize(value: number | undefined): value is number {
		return typeof value === 'number' && Number.isFinite(value) && value > 0
	}

	function updateFeedFrame(frame: VideoFrameInfo) {
		feedFps = frame.fps
		if (frame.width > 0 && frame.height > 0) {
			reportedAspectRatio = `${frame.width} / ${frame.height}`
		}
	}

	function requireSelectedImage(response: GetImagesResponse | undefined) {
		const image = pickImageForSource(response?.images, selectedSource)
		if (!image?.image) {
			throw new Error(`GetImages returned no image for ${selectedSource || resourceName}`)
		}

		return image
	}

	// A capture is the frame on screen when the button is pressed, never one fetched for the press.
	// Polling holds that frame's bytes. Live is WebRTC and holds none, so its frame is copied from the video.
	function shownImage() {
		return requireSelectedImage(imageQuery.data)
	}

	async function shownVideoFrame() {
		const video = modeGroup?.querySelector('video')
		if (!video) throw new Error('The live feed has no video to capture')
		return captureVideoFrame(video)
	}

	// The live 360 view draws its video into a WebGL texture, which cannot be copied, so it alone fetches a frame.
	async function fetchedImage() {
		const { data, error } = await exportScreenshotQuery.refetch()
		if (error) throw error
		return requireSelectedImage(data)
	}

	async function captureScreenshot(): Promise<MediaFrameCapture> {
		if (isLive && !displayAs360) return shownVideoFrame()

		const image = isLive ? await fetchedImage() : shownImage()
		const bytes = new Uint8Array(image.image)
		if (image.mimeType !== VIAM_DEPTH_MIME_TYPE) {
			return { binaryData: bytes, mimeType: image.mimeType || 'image/jpeg' }
		}

		// Depth frames save as the PNG the feed shows, since no viewer opens the raw format.
		const png = await encodeViamDepthBlob(bytes)
		if (!png) throw new Error('Failed to decode depth image')
		return { binaryData: new Uint8Array(await png.arrayBuffer()), mimeType: png.type }
	}

	async function captureForDataset(): Promise<MediaFrameCapture> {
		if (isLive && !displayAs360) return shownVideoFrame()

		const image = isLive ? await fetchedImage() : shownImage()
		const binaryData = new Uint8Array(image.image)
		return {
			binaryData,
			mimeType: image.mimeType,
			preview: await depthPreviewFor(binaryData, image.mimeType),
		}
	}
</script>

{#snippet checkboxField(
	label: string,
	getChecked: () => boolean,
	setChecked: (checked: boolean) => void
)}
	<Checkbox
		bind:checked={getChecked, setChecked}
		{label}
	/>
{/snippet}

{#snippet feedMedia()}
	{#if isShowingVideo}
		<SectionErrorReporterReset>
			<LiveOrPollingVideo
				{partID}
				{resourceName}
				fit={imageFit.current}
				{isLive}
				data={imageQuery.data}
				error={imageQuery.error}
				isLoading={imageQuery.isLoading}
				refetch={imageQuery.refetch}
				{showMousePositionTooltip}
				sourceName={selectedSource}
				onframe={updateFeedFrame}
				onpollingerror={reportFeedPollingError}
				onstreamerror={stopFeedOnStreamError}
			/>
		</SectionErrorReporterReset>
	{:else if isPlaying && isLive}
		<div
			aria-label="{resourceName} 360 view"
			class="size-full"
			role="img"
		>
			<!-- renderMode="always" keeps the live VideoTexture advancing each frame -->
			<Canvas renderMode="always">
				<LiveThreeSixtyCameraView
					{partID}
					{resourceName}
					coverage={panoCoverage}
				/>
			</Canvas>
		</div>
	{:else if isPlaying}
		<div
			aria-label="{resourceName} 360 view"
			class="size-full"
			role="img"
		>
			<Canvas>
				<ThreeSixtyCameraView
					data={imageQuery.data}
					coverage={panoCoverage}
				/>
			</Canvas>
		</div>
	{/if}
{/snippet}

{#snippet pointCloudLoading()}
	<div class="bg-medium absolute inset-0">
		{#if sectionErrors.isLoading}
			<Progress
				label="Loading"
				class="absolute inset-x-0 top-0"
			/>
		{/if}
	</div>
{/snippet}

{#snippet pointCloudRefreshRow()}
	<div class="min-w-0">
		<RefetchController
			refetchInterval={pointCloudRefetchInterval}
			queries={[pointcloudQuery]}
		/>
	</div>
{/snippet}

{#snippet feedFrame()}
	<MediaFrame
		label={resourceName}
		media={feedMedia}
		aspectRatio={frameAspectRatio}
		running={isPlaying}
		fps={frameFps}
		onstart={startFeed}
	>
		{#snippet source()}
			{#if sourceNames.length > 0 && !isLive}
				<div class="flex items-center gap-2">
					<span
						id={sourceLabelId}
						class="control-label shrink-0"
					>
						Source
					</span>
					<div class="max-w-50 min-w-0 flex-1">
						<Select
							bind:value={() => selectedSource, selectSource}
							aria-labelledby={sourceLabelId}
							items={sourceItems}
						/>
					</div>
				</div>
			{/if}
		{/snippet}

		<MediaFrame.Actions fit={imageFit}>
			<MediaFrame.Screenshot captureFrame={captureScreenshot} />
			<MediaFrame.PictureInPicture {pictureInPicture} />
			{#if addToDataset}
				<MediaFrame.AddToDataset {addToDataset} />
			{/if}
		</MediaFrame.Actions>
		<MediaFrame.Options>
			<MediaFrame.StartAutomatically
				bind:checked={
					() => feedStart.startsAutomatically,
					(checked) => {
						feedStart.startsAutomatically = checked
					}
				}
			/>
			<MediaFrame.CursorPosition bind:checked={showMousePositionTooltip} />
			{#if panoCoverage}
				{@render checkboxField(
					panoToggleLabel,
					() => displayAs360,
					(checked) => {
						displayAs360 = checked
					}
				)}
			{/if}
		</MediaFrame.Options>

		{#if isShowingVideo && isLive}
			<StreamResolutionRow
				{partID}
				{resourceName}
			/>
		{/if}

		<div class="min-w-0">
			<RefetchController
				{refetchInterval}
				allowLive
				queries={[imageQuery]}
			/>
		</div>
	</MediaFrame>
{/snippet}

{#snippet pointCloudFrame()}
	<!-- One frame from splash to cloud, so focus on Start point cloud is not dropped when the cloud lands. -->
	<PCDWidget
		bind:startAutomatically={
			() => pointCloudStart.startsAutomatically,
			(checked) => {
				pointCloudStart.startsAutomatically = checked
			}
		}
		label={resourceName}
		data={pointcloudQuery.data}
		fit={pointCloudFit}
		addToDataset={readPointCloudDatasetAction()}
		hasPictureInPicture
		running={isPointCloudRunning}
		startLabel="Start point cloud"
		placeholder={pointCloudLoading}
		onstart={pointCloudStart.start}
	>
		{@render pointCloudRefreshRow()}
	</PCDWidget>
{/snippet}

<ConnectionStatus {partID}>
	{#snippet connected()}
		<ControlSection
			title="Live feed"
			class={['flex-col', isFillingHeight && 'h-full min-h-0']}
			{sectionErrors}
			headingClass="pb-2"
		>
			<div
				bind:this={modeGroup}
				aria-label={modeLabel}
				class={['flex flex-col', isFillingHeight && 'min-h-0 flex-1']}
				role="group"
			>
				{#if isPointCloudMode}
					{@render pointCloudFrame()}
				{:else}
					{@render feedFrame()}
				{/if}
			</div>

			<!-- Outside the frame and its options panel, so the toggle keeps focus when the frame swaps. -->
			{#if supportsPointCloud}
				<div class="shrink-0 p-2">
					<ToggleButtons
						bind:value={mode}
						label="Mode"
						items={MODE_ITEMS}
					/>
				</div>
			{/if}
		</ControlSection>
	{/snippet}
</ConnectionStatus>
