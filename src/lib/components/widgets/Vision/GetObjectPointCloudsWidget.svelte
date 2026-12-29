<!--
@component
Fetches the objects the vision service segmented from a camera's point cloud and lists them, using `getObjectPointClouds`. The fetch runs only on the button press, because object point clouds are large and slow, and a press during a fetch is held back. The list changes only on a press, even while a live feed reads the same camera. It is a read, so it joins no conflict group. It takes `cameraName`, which fixes the camera and removes the Camera row. It needs a service that reports object point cloud support in `getProperties`, and a camera that can return a point cloud.
-->
<script
	module
	lang="ts"
>
	const BUSY_REASON = 'Wait for the object point clouds in flight to finish.'
</script>

<script lang="ts">
	import type { PointCloudObject } from '@viamrobotics/sdk'

	import { mdiPlayCircleOutline } from '@mdi/js'
	import { Icon } from '@viamrobotics/prime-ui'
	import { VisionClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { Section } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { createCameraChoice } from './camera-choice.svelte'
	import CameraSelect from './CameraSelect.svelte'
	import ObjectList from './ObjectList.svelte'

	interface Props {
		partID: string
		resourceName: string
		/**
		 * The camera to read, set by a host that renders one shared `Camera` row. Set, the widget
		 * renders no `Camera` row of its own. `''` is the service's default camera.
		 */
		// Set, the widget draws no Camera row. An empty string is the service's default camera.
		cameraName?: string
	}

	interface ObjectsSnapshot extends Required<Props> {
		objects: PointCloudObject[]
	}

	const { partID, resourceName, cameraName }: Props = $props()

	const cameraChoice = createCameraChoice(() => partID)

	const client = createResourceClient(
		VisionClient,
		() => partID,
		() => resourceName
	)

	const requestedCameraName = $derived(cameraName ?? cameraChoice.cameraName)

	// A read the user asks for, so it is a mutation. A query would share its errors and loading with a live view.
	const objectsMutation = createResourceMutation(client, 'getObjectPointClouds')

	// A copy, because the mutation drops its data on each press.
	let snapshot = $state.raw<ObjectsSnapshot>()
	// Not the mutation's `isPending`, which resets if the vision service changes while a fetch is in flight.
	let isGettingObjects = $state(false)
	let hasLastFetchFailed = $state(false)

	// Objects belong to the service and camera they came from, so they hide when either changes.
	const objects = $derived(
		snapshot?.partID === partID &&
			snapshot.resourceName === resourceName &&
			snapshot.cameraName === requestedCameraName
			? snapshot.objects
			: undefined
	)

	const statusText = $derived.by(() => {
		if (isGettingObjects) return 'Fetching.'
		return hasLastFetchFailed ? 'Fetch failed' : ''
	})

	// The button stays focusable while a fetch is in flight, so a press then is dropped here.
	async function fetchObjects() {
		if (isGettingObjects) return
		isGettingObjects = true
		hasLastFetchFailed = false
		const source = { partID, resourceName, cameraName: requestedCameraName }
		try {
			const fetched = await objectsMutation.mutateAsync([source.cameraName])
			snapshot = { ...source, objects: fetched }
		} catch {
			// The mutation's error reaches the section's indicator.
			hasLastFetchFailed = true
		} finally {
			isGettingObjects = false
		}
	}
</script>

<ApiSection
	class="min-w-0 grow flex-col gap-2"
	method="GetObjectPointClouds"
	api={ResourceTriplets.Vision}
	mutations={[objectsMutation]}
>
	<div class="flex flex-col gap-2">
		{#if cameraName === undefined}
			<CameraSelect choice={cameraChoice} />
		{/if}
		<div class="flex items-center gap-2">
			<div class="min-w-0 flex-1">
				<StatusLine
					text={statusText}
					isFailure={!isGettingObjects && hasLastFetchFailed}
				/>
			</div>
			<HeldBack reason={isGettingObjects ? BUSY_REASON : undefined}>
				{#snippet children(heldBack)}
					<button
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={fetchObjects}
					>
						<Icon
							icon={mdiPlayCircleOutline}
							size="sm"
						/>
						Get object point clouds
					</button>
				{/snippet}
			</HeldBack>
		</div>
	</div>

	<ObjectList
		objects={objects ?? []}
		withPreview
	/>
	{#if objects === undefined}
		<Section.Text>
			Press Get object point clouds to fetch. The query is large and slow.
		</Section.Text>
	{/if}
</ApiSection>
