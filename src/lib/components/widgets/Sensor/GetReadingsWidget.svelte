<!--
@component
Lists the sensor's readings, each as a term and its value, using `getReadings`. It is a read, so it joins no conflict group. It polls at a rate the reader picks, can pause or refresh, and copies the readings as JSON. It draws nothing until the part is connected.
-->
<script lang="ts">
	import { SensorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import ConnectionStatus from '#lib/components/ConnectionStatus.svelte'
	import CopyButton from '#lib/components/CopyButton.svelte'
	import ReadingsList from '#lib/components/ReadingsList.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'sensor/getReadings'
	)

	const client = createResourceClient(
		SensorClient,
		() => partID,
		() => resourceName
	)

	const readingsQuery = createResourceQuery(client, 'getReadings', () => ({
		refetchInterval: refetchInterval.current,
	}))

	// A reply with no readings draws as no reply does: one dash and nothing to copy.
	const readings = $derived(
		Object.keys(readingsQuery.data ?? {}).length > 0 ? readingsQuery.data : undefined
	)
</script>

<ConnectionStatus {partID}>
	{#snippet connected()}
		<ApiSection
			class="grow flex-col gap-2"
			queries={[readingsQuery]}
			method="GetReadings"
			api={ResourceTriplets.Sensor}
		>
			{#snippet actions()}
				{#if readings !== undefined}
					<CopyButton
						data={JSON.stringify(readings, null, 2)}
						ariaLabel="Copy JSON"
					/>
				{/if}
			{/snippet}
			{#if readings === undefined}
				<ReadoutRow
					label="Readings"
					value={undefined}
				/>
			{:else}
				<ReadingsList
					data={readings}
					showCopy={false}
				/>
			{/if}
			<div class="mt-auto">
				<RefetchController
					{refetchInterval}
					queries={[readingsQuery]}
				/>
			</div>
		</ApiSection>
	{/snippet}
</ConnectionStatus>
