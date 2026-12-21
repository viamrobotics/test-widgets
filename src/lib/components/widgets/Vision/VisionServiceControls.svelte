<!--
@component
Draws a vision service's camera feed at the full container width, with detection boxes and a legend of labels and classifications over it and its controls in the panel its options button opens. It polls `captureAllFromCamera` and `getProperties`, and asks for detections and classifications only when the service reports them. When `getProperties` reports object point cloud support, a Mode toggle switches the frame to the object point clouds, read with `getObjectPointClouds` and drawn on the camera's whole cloud from `getPointCloud` on the camera. It is a read, so it joins no conflict group. It takes `minimumConfidence`, the mlmodel service's `default_minimum_confidence`, and `labelConfidences`, its `label_confidences`, which show under the feed which detections the service keeps. It reads a camera chosen in its Camera row, which starts on the service's default camera.
-->
<script
	module
	lang="ts"
>
	const CAPTURE_ALL_METHOD = 'CaptureAllFromCamera'
	const OBJECT_POINT_CLOUDS_METHOD = 'GetObjectPointClouds'
	const SLOW_MESSAGE = 'This request is taking a long time to complete.'

	// GetProperties polls at most once a second, and the image and point clouds at most every 50 ms.
	const PROPERTIES_MIN_INTERVAL_MS = 1000
	const CAPTURE_MIN_INTERVAL_MS = 50

	const DETECTIONS_MODE = 'detections'
	const OBJECT_POINT_CLOUDS_MODE = 'object-point-clouds'
	const MODE_ITEMS = [
		{ value: DETECTIONS_MODE, label: 'Detections' },
		{ value: OBJECT_POINT_CLOUDS_MODE, label: 'Object point clouds' },
	]
</script>

<script lang="ts">
	import type { MediaFrameCapture } from '#lib/components/MediaFrame/media-frame-capture.js'

	import { Checkbox, ToggleButtons } from '@viamrobotics/prime-controls'
	import { Progress } from '@viamrobotics/prime-ui'
	import { CameraClient, VisionClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import { useAddToDatasetAction } from '#lib/add-image-to-dataset.js'
	import ConnectionStatus from '#lib/components/ConnectionStatus.svelte'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import { createStartGate } from '#lib/components/MediaFrame/start-gate.svelte.js'
	import {
		createRefetchIntervalStore,
		type RefetchInterval,
		RefetchIntervals,
	} from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { tick, untrack } from 'svelte'

	import type { ObjectsScene } from './vision-service-controls.ts'

	import { createCameraChoice } from './camera-choice.svelte'
	import CameraSelect from './CameraSelect.svelte'
	import { describeConfidenceLine } from './confidence-line'
	import Image from './Image.svelte'
	import ObjectPointClouds from './ObjectPointClouds.svelte'
	import { useSlowRequest } from './useSlowRequest.svelte.ts'

	interface Props {
		partID: string
		resourceName: string
		/** The mlmodel service's `default_minimum_confidence`. Only 0 to 1 shows. The service applies it. */
		// The mlmodel service's default_minimum_confidence. Only 0 to 1 shows. The service applies it.
		minimumConfidence?: number
		/** The mlmodel service's `label_confidences`. Only values from 0 to 1 show. The service applies them. */
		// The mlmodel service's label_confidences. Only values from 0 to 1 show. The service applies them.
		labelConfidences?: Record<string, number>
	}

	const { partID, resourceName, minimumConfidence, labelConfidences }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'vision-service'
	)

	// Object point clouds are large and slow, so they default to a manual refresh.
	const getObjectPointCloudsRefetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'vision-service-get-object-point-clouds',
		RefetchIntervals.MANUAL
	)

	const imageStart = createStartGate(
		() => `vision-service-wait-to-start-feed/${partID}/${resourceName}`,
		false
	)

	const pointCloudsStart = createStartGate(
		() => `vision-service-wait-to-start-point-clouds/${partID}/${resourceName}`,
		true
	)

	const client = createResourceClient(
		VisionClient,
		() => partID,
		() => resourceName
	)

	let mode = $state(DETECTIONS_MODE)
	let showsCameraPointCloud = $state(true)
	// The objects and the cloud they are drawn on, from one round of reads.
	let objectsScene = $state.raw<ObjectsScene>()

	const isImageStarted = $derived(imageStart.isRunning)
	const arePointCloudsStarted = $derived(pointCloudsStart.isRunning)

	const propertiesQuery = createResourceQuery(client, 'getProperties', () => ({
		refetchInterval: propertiesInterval(),
	}))

	const cameraChoice = createCameraChoice(
		() => partID,
		() => propertiesQuery.data?.defaultCamera
	)

	const confidenceLine = $derived(describeConfidenceLine(minimumConfidence, labelConfidences))

	// Only a report of support shows the Mode toggle, so Detections mode shows while GetProperties is unanswered.
	const supportsObjectPointClouds = $derived(
		propertiesQuery.data?.objectPointCloudsSupported === true
	)

	const isObjectPointCloudsMode = $derived(
		supportsObjectPointClouds && mode === OBJECT_POINT_CLOUDS_MODE
	)

	const captureAllQuery = createResourceQuery(
		client,
		'captureAllFromCamera',
		(): Parameters<VisionClient['captureAllFromCamera']> => [
			cameraChoice.cameraName,
			{
				returnImage: true,
				returnClassifications: Boolean(propertiesQuery.data?.classificationsSupported),
				returnDetections: Boolean(propertiesQuery.data?.detectionsSupported),
				returnObjectPointClouds: false,
			},
		],
		() => ({
			enabled: isImageStarted && !isObjectPointCloudsMode,
			refetchInterval: boundedInterval(refetchInterval.current, CAPTURE_MIN_INTERVAL_MS),
		})
	)

	const getObjectPointCloudsQuery = createResourceQuery(
		client,
		'getObjectPointClouds',
		(): Parameters<VisionClient['getObjectPointClouds']> => [cameraChoice.cameraName],
		() => ({
			enabled: arePointCloudsStarted && isObjectPointCloudsMode,
			refetchInterval: false,
		})
	)

	// The camera whose frame the objects are in. `Default camera` sends an empty name, which only GetProperties can resolve.
	const objectsCameraName = $derived(
		cameraChoice.cameraName || (propertiesQuery.data?.defaultCamera ?? '')
	)

	const cameraClient = createResourceClient(
		CameraClient,
		() => partID,
		() => objectsCameraName
	)

	// The camera's whole cloud, drawn behind the objects.
	const cameraPointCloudQuery = createResourceQuery(cameraClient, 'getPointCloud', () => ({
		enabled:
			arePointCloudsStarted &&
			isObjectPointCloudsMode &&
			showsCameraPointCloud &&
			objectsCameraName !== '',
		refetchInterval: false,
	}))

	const sectionErrors = useSectionErrors(() => ({ queries: modeQueries }))

	const readAddToDatasetAction = useAddToDatasetAction(() => ({
		partID,
		cameraName: capturedCameraName,
		methodName: 'captureAllFromCamera',
	}))

	const drawsCameraPointCloud = $derived(showsCameraPointCloud && objectsCameraName !== '')

	const objectPointCloudsQueries = $derived(
		drawsCameraPointCloud
			? [getObjectPointCloudsQuery, cameraPointCloudQuery]
			: [getObjectPointCloudsQuery]
	)

	const modeQueries = $derived(
		isObjectPointCloudsMode
			? [propertiesQuery, ...objectPointCloudsQueries]
			: [propertiesQuery, captureAllQuery]
	)

	const sectionMethod = $derived(
		isObjectPointCloudsMode ? OBJECT_POINT_CLOUDS_METHOD : CAPTURE_ALL_METHOD
	)

	// `Default camera` sends an empty name, and the service resolves it to its own default camera.
	const capturedCameraName = $derived(
		cameraChoice.cameraName || (propertiesQuery.data?.defaultCamera ?? '')
	)

	const addToDataset = $derived.by(() => {
		const action = readAddToDatasetAction()
		if (!action) return undefined
		return { ...action, captureFrame: captureRawFrame }
	})

	// Latches a pair only once both reads of a round have settled, so objects are not drawn on another round's cloud.
	$effect(() => {
		const objects = getObjectPointCloudsQuery.data
		// A new camera has no response yet, and the last camera's objects are not its own.
		if (objects === undefined) {
			objectsScene = undefined
			return
		}

		if (getObjectPointCloudsQuery.isFetching) return
		if (!drawsCameraPointCloud) {
			objectsScene = { objects, backdrop: undefined }
			return
		}

		if (cameraPointCloudQuery.isFetching) return
		objectsScene = { objects, backdrop: cameraPointCloudQuery.data }
	})

	const captureAllSlow = useSlowRequest(() => captureAllQuery.isFetching)
	const propertiesSlow = useSlowRequest(() => propertiesQuery.isFetching)
	const objectPointCloudsSlow = useSlowRequest(() => getObjectPointCloudsQuery.isFetching)

	const detectionsSlow = $derived(captureAllSlow.isSlow || propertiesSlow.isSlow)

	// Neither read polls on its own timer, since two timers drift apart. This one starts both reads of a round together.
	$effect(() => {
		const interval = boundedInterval(
			getObjectPointCloudsRefetchInterval.current,
			CAPTURE_MIN_INTERVAL_MS
		)

		if (interval === false || !arePointCloudsStarted || !isObjectPointCloudsMode) return
		let timeout: ReturnType<typeof setTimeout> | undefined
		let isStopped = false

		const readThenWait = async () => {
			await readObjectsRound()
			if (!isStopped) timeout = setTimeout(readThenWait, interval)
		}

		timeout = setTimeout(readThenWait, interval)

		return () => {
			isStopped = true
			clearTimeout(timeout)
		}
	})

	// A single-choice toggle reports an empty value when its pressed option is pressed again, which keeps the mode.
	function selectMode(next: string | undefined) {
		if (next) mode = next
	}

	function boundedInterval(interval: RefetchInterval, minimumMs: number): number | false {
		return interval === false ? false : Math.max(interval, minimumMs)
	}

	// GetProperties follows the capture's refresh row, which Object point clouds mode hides, so it stops there.
	function propertiesInterval(): number | false {
		if (mode === OBJECT_POINT_CLOUDS_MODE) return false
		return boundedInterval(refetchInterval.current, PROPERTIES_MIN_INTERVAL_MS)
	}

	function readObjectsRound() {
		return Promise.all(
			untrack(() => objectPointCloudsQueries).map(async (query) => query.refetch())
		)
	}

	// Turning the camera cloud on reads the objects again too, so the pair comes from one round.
	function setShowsCameraPointCloud(next: boolean) {
		showsCameraPointCloud = next
		if (next && arePointCloudsStarted) void tick().then(readObjectsRound)
	}

	// The dataset gets the raw frame in its own format. The boxes are only drawn on screen.
	async function captureRawFrame(): Promise<MediaFrameCapture> {
		const image = captureAllQuery.data?.image
		if (!image) throw new Error('No frame has been captured yet')
		return { binaryData: image.image, mimeType: image.mimeType }
	}
</script>

{#snippet slowLine()}
	<p class="text-subtle-2 text-xs italic">{SLOW_MESSAGE}</p>
{/snippet}

<ConnectionStatus {partID}>
	{#snippet connected()}
		<!-- 224 steps of 4 px is the board's 896 px maximum. -->
		<div class="mx-auto flex w-full max-w-4xl min-w-0 flex-col">
			<ControlSection
				title={sectionMethod}
				class="min-w-0 flex-col gap-2"
				{sectionErrors}
			>
				{#snippet heading()}
					<Section.Method
						method={sectionMethod}
						api={ResourceTriplets.Vision}
					/>
				{/snippet}

				{#if supportsObjectPointClouds}
					<ToggleButtons
						bind:value={() => mode, selectMode}
						label="Mode"
						items={MODE_ITEMS}
					/>
				{/if}

				{#if isObjectPointCloudsMode}
					{@render objectPointClouds()}
				{:else}
					{@render detections()}
				{/if}
			</ControlSection>
		</div>
	{/snippet}
</ConnectionStatus>

{#snippet cameraRow()}
	<div class="flex">
		<CameraSelect choice={cameraChoice} />
	</div>
{/snippet}

{#snippet detections()}
	<Section.Body>
		<Image
			bind:startAutomatically={
				() => imageStart.startsAutomatically,
				(checked) => {
					imageStart.startsAutomatically = checked
				}
			}
			label={CAPTURE_ALL_METHOD}
			data={captureAllQuery.data}
			detectionsSupported={Boolean(propertiesQuery.data?.detectionsSupported)}
			classificationsSupported={Boolean(propertiesQuery.data?.classificationsSupported)}
			running={isImageStarted}
			pictureInPictureKey={`${resourceName}-capture`}
			{addToDataset}
			source={cameraRow}
			onstart={imageStart.start}
		>
			<div class="w-58 max-w-full">
				<RefetchController
					allowLive
					{refetchInterval}
					queries={[propertiesQuery, captureAllQuery]}
				/>
			</div>
		</Image>
	</Section.Body>

	{#if confidenceLine}
		<p class="text-subtle-2 text-xs">{confidenceLine}</p>
	{/if}

	{#if detectionsSlow}
		{@render slowLine()}
	{/if}
{/snippet}

{#snippet objectPointCloudsLoading()}
	<div class="bg-light grid size-full place-content-center">
		<Progress
			label="Loading object point clouds"
			class="w-48"
		/>
	</div>
{/snippet}

{#snippet objectPointClouds()}
	<Section.Body>
		<ObjectPointClouds
			bind:startAutomatically={
				() => pointCloudsStart.startsAutomatically,
				(checked) => {
					pointCloudsStart.startsAutomatically = checked
				}
			}
			label={OBJECT_POINT_CLOUDS_METHOD}
			objects={objectsScene?.objects}
			backdrop={objectsScene?.backdrop}
			running={arePointCloudsStarted}
			startLabel="Start object point clouds"
			placeholder={objectPointCloudsLoading}
			source={cameraRow}
			onstart={pointCloudsStart.start}
		>
			<Checkbox
				bind:checked={() => showsCameraPointCloud, setShowsCameraPointCloud}
				label="Show camera point cloud"
			/>
			<div class="w-58 max-w-full">
				<RefetchController
					refetchInterval={getObjectPointCloudsRefetchInterval}
					queries={objectPointCloudsQueries}
				/>
			</div>
		</ObjectPointClouds>
	</Section.Body>

	{#if arePointCloudsStarted && objectPointCloudsSlow.isSlow}
		{@render slowLine()}
	{/if}
{/snippet}
