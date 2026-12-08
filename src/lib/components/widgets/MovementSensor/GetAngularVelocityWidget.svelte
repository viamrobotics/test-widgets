<!--
@component
Shows the sensor's angular velocity per axis in °/s, using `getAngularVelocity`. It is a read, so it joins no conflict group. It polls on a rate the Pause, Refresh, and rate controls set. It needs a movement sensor that reports angular velocity.
-->
<script
	module
	lang="ts"
>
	const UNIT = '°/s'
</script>

<script lang="ts">
	import { MovementSensorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { MISSING_VALUE } from '#lib/components/missing-value.js'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import Vector3 from './Vector3.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const labelId = $props.id()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'movement-sensor/getAngularVelocity'
	)

	const client = createResourceClient(
		MovementSensorClient,
		() => partID,
		() => resourceName
	)

	const angularVelocityQuery = createResourceQuery(client, 'getAngularVelocity', () => ({
		refetchInterval: refetchInterval.current,
	}))
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetAngularVelocity"
	api={ResourceTriplets.MovementSensor}
	queries={[angularVelocityQuery]}
>
	<div class="flex min-w-0 flex-col gap-1">
		<span
			id={labelId}
			class="control-label"
		>
			Angular velocity
		</span>
		{#if angularVelocityQuery.data === undefined}
			<span
				aria-labelledby={labelId}
				class="readout font-roboto-mono"
				role="group"
			>
				<span class="readout-value">{MISSING_VALUE}</span>
			</span>
		{:else}
			<div
				aria-labelledby={labelId}
				class="min-w-0"
				role="group"
			>
				<Vector3
					data={angularVelocityQuery.data}
					unit={UNIT}
				/>
			</div>
		{/if}
	</div>
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[angularVelocityQuery]}
		/>
	</div>
</ApiSection>
