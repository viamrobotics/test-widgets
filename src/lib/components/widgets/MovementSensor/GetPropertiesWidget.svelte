<!--
@component
Lists which readings the sensor supports, using `getProperties`. It is a read, so it joins no conflict group. It polls on a rate the Pause, Refresh, and rate controls set. Read it first to see which of the other widgets the sensor supports.
-->
<script lang="ts">
	import { MovementSensorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import PropertiesReadout from './PropertiesReadout.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'movement-sensor/getProperties'
	)

	const client = createResourceClient(
		MovementSensorClient,
		() => partID,
		() => resourceName
	)

	const propertiesQuery = createResourceQuery(client, 'getProperties', () => ({
		refetchInterval: refetchInterval.current,
	}))
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetProperties"
	api={ResourceTriplets.MovementSensor}
	queries={[propertiesQuery]}
>
	<PropertiesReadout properties={propertiesQuery.data} />
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[propertiesQuery]}
		/>
	</div>
</ApiSection>
