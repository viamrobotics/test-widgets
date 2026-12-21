<!--
@component
Shows the sensor's orientation, using `getOrientation`. It is a read, so it joins no conflict group. It polls on a rate the Pause, Refresh, and rate controls set. It first reads `getProperties` and polls only when the sensor reports orientation, and says so when it does not.
-->
<script lang="ts">
	import { MovementSensorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { Section } from '#lib/components/Section/index.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { useMovementSensorSupport } from './movement-sensor-support.svelte'
	import Orientation from './Orientation.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'movement-sensor/getOrientation'
	)

	const client = createResourceClient(
		MovementSensorClient,
		() => partID,
		() => resourceName
	)

	const support = useMovementSensorSupport(client, 'orientationSupported')

	const query = createResourceQuery(client, 'getOrientation', () => ({
		enabled: support.isSupported,
		refetchInterval: refetchInterval.current,
	}))
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetOrientation"
	api={ResourceTriplets.MovementSensor}
	queries={[support.propertiesQuery, query]}
>
	{#if support.isUnsupported}
		<Section.Text>{support.unsupportedMessage}</Section.Text>
	{:else}
		{#if query.data !== undefined}
			<Orientation data={query.data} />
		{/if}
		<div class="mt-auto">
			<RefetchController
				{refetchInterval}
				queries={[query]}
			/>
		</div>
	{/if}
</ApiSection>
