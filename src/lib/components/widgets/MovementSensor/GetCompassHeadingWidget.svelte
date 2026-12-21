<!--
@component
Shows the sensor's compass heading in degrees, using `getCompassHeading`. It is a read, so it joins no conflict group. It polls on a rate the Pause, Refresh, and rate controls set. It first reads `getProperties` and polls only when the sensor reports compass heading, and says so when it does not. While it is mounted, `MovementSensor.PositionMap` draws from its reads and follows its Pause.
-->
<script lang="ts">
	import { MovementSensorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { Section } from '#lib/components/Section/index.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import CompassHeading from './CompassHeading.svelte'
	import { useMovementSensorState, usePollOwnership } from './movement-sensor-state.svelte'
	import { useMovementSensorSupport } from './movement-sensor-support.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'movement-sensor/getCompassHeading'
	)

	const client = createResourceClient(
		MovementSensorClient,
		() => partID,
		() => resourceName
	)

	const support = useMovementSensorSupport(client, 'compassHeadingSupported')

	const query = createResourceQuery(client, 'getCompassHeading', () => ({
		enabled: support.isSupported,
		refetchInterval: refetchInterval.current,
	}))

	usePollOwnership(
		useMovementSensorState(
			() => partID,
			() => resourceName
		),
		'getCompassHeading'
	)
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetCompassHeading"
	api={ResourceTriplets.MovementSensor}
	queries={[support.propertiesQuery, query]}
>
	{#if support.isUnsupported}
		<Section.Text>{support.unsupportedMessage}</Section.Text>
	{:else}
		{#if query.data !== undefined}
			<CompassHeading data={query.data} />
		{/if}
		<div class="mt-auto">
			<RefetchController
				{refetchInterval}
				queries={[query]}
			/>
		</div>
	{/if}
</ApiSection>
