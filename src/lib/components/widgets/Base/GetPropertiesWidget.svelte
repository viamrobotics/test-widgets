<!--
@component
Shows the base's width, turning radius, and wheel circumference in meters, using `getProperties`. It is a read, so it joins no conflict group. It polls at a rate the reader picks and can pause or refresh.
-->
<script lang="ts">
	import { BaseClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { formatNumeric } from '#lib/format.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		BaseClient,
		() => partID,
		() => resourceName
	)

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'base/getProperties'
	)

	const propertiesQuery = createResourceQuery(client, 'getProperties', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const properties = $derived(propertiesQuery.data)

	function format(meters: number | undefined) {
		return meters === undefined ? undefined : formatNumeric(meters)
	}

	const rows = $derived([
		{ label: 'Width', value: format(properties?.widthMeters) },
		{ label: 'Turning radius', value: format(properties?.turningRadiusMeters) },
		{ label: 'Wheel circumference', value: format(properties?.wheelCircumferenceMeters) },
	])
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetProperties"
	api={ResourceTriplets.Base}
	queries={[propertiesQuery]}
>
	<div class="flex flex-col gap-1">
		{#each rows as row (row.label)}
			<ReadoutRow
				label={row.label}
				value={row.value}
				suffix="m"
			/>
		{/each}
	</div>
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[propertiesQuery]}
		/>
	</div>
</ApiSection>
