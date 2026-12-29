<!--
@component
Shows every reading the sensor returns as a list, using `getReadings`, with a button that copies them as JSON. It is a read, so it joins no conflict group. It polls on a rate the Pause, Refresh, and rate controls set. It works with any movement sensor. Its config prop is `startPaused`.
-->
<script lang="ts">
	import { MovementSensorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import CopyButton from '#lib/components/CopyButton.svelte'
	import ReadingsList from '#lib/components/ReadingsList.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import {
		createRefetchIntervalStore,
		RefetchIntervals,
	} from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	interface Props {
		partID: string
		resourceName: string
		/**
		 * `true` reads once and then waits for Resume, where the widget otherwise polls from the
		 * start. `getReadings` runs every read the sensor has, so a card with the other reads on it
		 * can leave this one idle. It applies until the reader picks Pause, Resume, or a rate, which
		 * the browser then remembers. Read once, at setup.
		 */
		startPaused?: boolean
	}

	const { partID, resourceName, startPaused = false }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'movement-sensor/getReadings',
		untrack(() => (startPaused ? RefetchIntervals.MANUAL : undefined))
	)

	const client = createResourceClient(
		MovementSensorClient,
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

<ApiSection
	class="grow flex-col gap-2"
	method="GetReadings"
	api={ResourceTriplets.MovementSensor}
	queries={[readingsQuery]}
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
