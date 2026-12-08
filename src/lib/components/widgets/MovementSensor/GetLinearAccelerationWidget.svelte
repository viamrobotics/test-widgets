<!--
@component
Shows the sensor's linear acceleration per axis in m/s², using `getLinearAcceleration`. It is a read, so it joins no conflict group. It polls on a rate the Pause, Refresh, and rate controls set. It needs a movement sensor that reports linear acceleration.
-->
<script
	module
	lang="ts"
>
	const UNIT = 'm/s²'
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
		'movement-sensor/getLinearAcceleration'
	)

	const client = createResourceClient(
		MovementSensorClient,
		() => partID,
		() => resourceName
	)

	const linearAccelerationQuery = createResourceQuery(client, 'getLinearAcceleration', () => ({
		refetchInterval: refetchInterval.current,
	}))
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetLinearAcceleration"
	api={ResourceTriplets.MovementSensor}
	queries={[linearAccelerationQuery]}
>
	<div class="flex min-w-0 flex-col gap-1">
		<span
			id={labelId}
			class="control-label"
		>
			Linear acceleration
		</span>
		{#if linearAccelerationQuery.data === undefined}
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
					data={linearAccelerationQuery.data}
					unit={UNIT}
				/>
			</div>
		{/if}
	</div>
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[linearAccelerationQuery]}
		/>
	</div>
</ApiSection>
