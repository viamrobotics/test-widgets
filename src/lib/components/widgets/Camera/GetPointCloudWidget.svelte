<!--
@component
Fetches one point cloud from the camera and previews it, using `getPointCloud`, with an Add to dataset action. The fetch runs only on the button press, and a press during a fetch is dropped. The preview changes only on a press, even while a live view polls the same camera. It is a read, so it joins no conflict group. It needs a camera that reports point cloud support, which `Camera.GetProperties` shows as `supportsPcd`. It takes no config props.
-->
<script
	module
	lang="ts"
>
	const BUSY_REASON = 'Wait for the point cloud in flight to finish.'
</script>

<script lang="ts">
	import { CameraClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import { useAddToDatasetAction } from '#lib/add-image-to-dataset.js'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import PcdWidget from '../PCD/PCDWidget.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	interface PointCloudSnapshot extends Props {
		data: Uint8Array
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		CameraClient,
		() => partID,
		() => resourceName
	)

	// A read the user asks for, so it is a mutation. A query would share its errors and loading with a live view.
	const pointCloudMutation = createResourceMutation(client, 'getPointCloud')

	const readAddToDatasetAction = useAddToDatasetAction(() => ({
		partID,
		cameraName: resourceName,
		methodName: 'getPointCloud',
	}))

	// A copy, because the mutation drops its data on each press.
	let snapshot = $state.raw<PointCloudSnapshot>()
	// Not the mutation's `isPending`, which resets if the camera changes while a fetch is in flight.
	let isGettingPointCloud = $state(false)
	let hasLastFetchFailed = $state(false)

	// A point cloud belongs to the camera it came from, so it hides when the camera changes.
	const pointCloud = $derived(
		snapshot?.partID === partID && snapshot.resourceName === resourceName
			? snapshot.data
			: undefined
	)

	// The button stays focusable while a fetch is in flight, so a press then is dropped here.
	async function fetchPointCloud() {
		if (isGettingPointCloud) return
		isGettingPointCloud = true
		hasLastFetchFailed = false
		const camera = { partID, resourceName }
		try {
			const data = await pointCloudMutation.mutateAsync([])
			snapshot = { ...camera, data }
		} catch {
			// The mutation's error reaches the section's indicator.
			hasLastFetchFailed = true
		} finally {
			isGettingPointCloud = false
		}
	}

	const isFailureShown = $derived(!isGettingPointCloud && hasLastFetchFailed)
	const statusText = $derived.by(() => {
		if (isGettingPointCloud) return 'Getting point cloud.'
		if (hasLastFetchFailed) return 'Get point cloud failed'
		return pointCloud === undefined ? '' : 'Got point cloud.'
	})
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetPointCloud"
	api={ResourceTriplets.Camera}
	mutations={[pointCloudMutation]}
>
	<div class="flex items-center gap-2">
		<HeldBack reason={isGettingPointCloud ? BUSY_REASON : undefined}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={fetchPointCloud}
				>
					{#if isGettingPointCloud}
						<span
							class="progress-dots"
							aria-hidden="true"
						></span>
					{/if}
					Get point cloud
				</button>
			{/snippet}
		</HeldBack>
		<div class="min-w-0 flex-1">
			<StatusLine
				text={statusText}
				isFailure={isFailureShown}
				isSpokenOnly={!isFailureShown}
			/>
		</div>
	</div>

	<PcdWidget
		label={resourceName}
		data={pointCloud}
		addToDataset={readAddToDatasetAction()}
	/>
</ApiSection>
