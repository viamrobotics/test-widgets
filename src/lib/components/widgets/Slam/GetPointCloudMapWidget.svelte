<!--
@component
Fetches the SLAM service's point cloud map and previews it, using `getPointCloudMap`, with a checkbox to return the edited map. The fetch runs only on the button press, because the map is large, and a press during a fetch is dropped. It is a read, so it joins no conflict group. It takes no config props.
-->
<script
	module
	lang="ts"
>
	const BUSY_REASON = 'Wait for the point cloud map in flight to finish.'
</script>

<script lang="ts">
	import { Checkbox } from '@viamrobotics/prime-controls'
	import { SlamClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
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
		SlamClient,
		() => partID,
		() => resourceName
	)

	let shouldReturnEditedMap = $state(false)
	let hasLastFetchFailed = $state(false)

	// Disabled so nothing is fetched until the button is pressed.
	const pointCloudMapQuery = createResourceQuery(
		client,
		'getPointCloudMap',
		(): Parameters<SlamClient['getPointCloudMap']> => [shouldReturnEditedMap],
		() => ({
			enabled: false,
			refetchInterval: false,
		})
	)

	// The button stays focusable while a fetch is in flight, so a press then is dropped here.
	async function fetchPointCloudMap() {
		if (pointCloudMapQuery.isFetching) return
		hasLastFetchFailed = false
		const { error } = await pointCloudMapQuery.refetch()
		hasLastFetchFailed = Boolean(error)
	}

	const isFailureShown = $derived(!pointCloudMapQuery.isFetching && hasLastFetchFailed)
	const statusText = $derived.by(() => {
		if (pointCloudMapQuery.isFetching) return 'Getting point cloud map.'
		if (hasLastFetchFailed) return 'Get point cloud map failed'
		return pointCloudMapQuery.data === undefined ? '' : 'Got point cloud map.'
	})
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetPointCloudMap"
	api={ResourceTriplets.Slam}
	queries={[pointCloudMapQuery]}
>
	<Checkbox
		bind:checked={shouldReturnEditedMap}
		label="Return edited map"
	/>

	<div class="flex items-center gap-2">
		<HeldBack reason={pointCloudMapQuery.isFetching ? BUSY_REASON : undefined}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={fetchPointCloudMap}
				>
					{#if pointCloudMapQuery.isFetching}
						<span
							class="progress-dots"
							aria-hidden="true"
						></span>
					{/if}
					Get point cloud map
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
		data={pointCloudMapQuery.data}
	/>
</ApiSection>
