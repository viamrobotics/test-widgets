<!--
@component
Fetches one point cloud from the camera and previews it, using `getPointCloud`, with an Add to dataset action. The fetch runs only on the button press, and a press during a fetch is dropped. It is a read, so it joins no conflict group. It needs a camera that reports point cloud support, which `Camera.GetProperties` shows as `supportsPcd`. It takes no config props.
-->
<script
	module
	lang="ts"
>
	const BUSY_REASON = 'Wait for the point cloud in flight to finish.'
</script>

<script lang="ts">
	import { CameraClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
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

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		CameraClient,
		() => partID,
		() => resourceName
	)

	// Disabled so nothing is fetched until the button is pressed.
	const pointCloudQuery = createResourceQuery(client, 'getPointCloud', () => ({
		enabled: false,
		refetchInterval: false,
	}))

	const readAddToDatasetAction = useAddToDatasetAction(() => ({
		partID,
		cameraName: resourceName,
		methodName: 'getPointCloud',
	}))

	let isGettingPointCloud = $state(false)
	let hasLastFetchFailed = $state(false)

	// The button stays focusable while a fetch is in flight, so a press then is dropped here.
	async function fetchPointCloud() {
		if (isGettingPointCloud) return
		isGettingPointCloud = true
		hasLastFetchFailed = false
		try {
			const { error } = await pointCloudQuery.refetch()
			if (error) hasLastFetchFailed = true
		} finally {
			isGettingPointCloud = false
		}
	}

	const statusText = $derived.by(() => {
		if (isGettingPointCloud) return 'Getting point cloud.'
		return hasLastFetchFailed ? 'Get point cloud failed' : ''
	})
</script>

<ApiSection
	class="grow flex-col gap-3"
	method="GetPointCloud"
	api={ResourceTriplets.Camera}
	queries={[pointCloudQuery]}
>
	<div class="flex flex-col gap-2">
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
		<StatusLine text={statusText} />
	</div>

	{#if pointCloudQuery.data !== undefined}
		<PcdWidget
			label={resourceName}
			data={pointCloudQuery.data}
			addToDataset={readAddToDatasetAction()}
		/>
	{/if}
</ApiSection>
