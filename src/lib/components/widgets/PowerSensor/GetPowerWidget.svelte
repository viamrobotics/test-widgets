<!--
@component
Shows the sensor's power reading, using `getPower`, and polls it with Pause and Refresh controls and a rate picker. It is a read, so it joins no conflict group.
-->
<script lang="ts">
	import { PowerSensorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import PowerReading from './PowerReading.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'power-sensor/getPower'
	)

	const client = createResourceClient(
		PowerSensorClient,
		() => partID,
		() => resourceName
	)

	const query = createResourceQuery(client, 'getPower', () => ({
		refetchInterval: refetchInterval.current,
	}))
</script>

<ApiSection
	class="grow flex-col gap-2"
	queries={[query]}
	method="GetPower"
	api={ResourceTriplets.PowerSensor}
>
	<PowerReading data={query.data} />
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[query]}
		/>
	</div>
</ApiSection>
