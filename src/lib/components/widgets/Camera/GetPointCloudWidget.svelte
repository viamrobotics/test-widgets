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

	const getAddToDatasetAction = useAddToDatasetAction(() => ({
		partID,
		cameraName: resourceName,
		methodName: 'getPointCloud',
	}))

	const BUSY_REASON = 'Wait for the point cloud in flight to finish.'

	let isGettingPointCloud = $state(false)
	let hasLastFetchFailed = $state(false)

	// The button stays focusable while a fetch is in flight, so a press then is dropped here.
	const getPointCloud = async () => {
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
	method="GetPointCloud"
	api={ResourceTriplets.Camera}
	queries={[pointCloudQuery]}
	class="grow flex-col gap-3"
>
	<div class="flex flex-col gap-2">
		<HeldBack reason={isGettingPointCloud ? BUSY_REASON : undefined}>
			{#snippet children(heldBack)}
				<button
					type="button"
					class="button button-dark button-compact"
					{...heldBack}
					onclick={getPointCloud}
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
			data={pointCloudQuery.data}
			label={resourceName}
			addToDataset={getAddToDatasetAction()}
		/>
	{/if}
</ApiSection>
