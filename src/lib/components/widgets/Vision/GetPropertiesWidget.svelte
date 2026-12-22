<!--
@component
Shows which results the vision service supports, classifications, detections, object point clouds, and 3D detections, with its default camera, using `getProperties`. It reads once, retrying until the first answer, and Refresh reads again. It is a read, so it joins no conflict group. It takes no config props. A page leaves out the widgets for a result this reports as `false`.
-->
<script lang="ts">
	import { VisionClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import RefreshButton from '#lib/components/RefreshButton.svelte'
	import { useRetryUntilRead } from '#lib/components/retry-until-read.svelte.js'
	import SupportRow from '#lib/components/SupportRow.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		VisionClient,
		() => partID,
		() => resourceName
	)

	// The properties do not change while the service runs, so they are read once.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })
	useRetryUntilRead(propertiesQuery)

	// An empty name means the service has no default camera.
	const defaultCamera = $derived(propertiesQuery.data?.defaultCamera || undefined)
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetProperties"
	api={ResourceTriplets.Vision}
	queries={[propertiesQuery]}
>
	{#snippet actions()}
		<RefreshButton
			label="Refresh properties"
			queries={[propertiesQuery]}
		/>
	{/snippet}
	<div class="field-grid gap-y-1">
		<SupportRow
			label="Classifications"
			isSupported={propertiesQuery.data?.classificationsSupported}
		/>
		<SupportRow
			label="Detections"
			isSupported={propertiesQuery.data?.detectionsSupported}
		/>
		<SupportRow
			label="Object point clouds"
			isSupported={propertiesQuery.data?.objectPointCloudsSupported}
		/>
		<SupportRow
			label="3D detections"
			isSupported={propertiesQuery.data?.detections3dSupported}
		/>
		<ReadoutRow
			label="Default camera"
			value={defaultCamera}
		/>
	</div>
</ApiSection>
