<!--
@component
Shows the base's width, turning radius, and wheel circumference in meters, using `getProperties`. It is a read, so it joins no conflict group. It reads once, retrying until the first answer, and Refresh reads again.
-->
<script lang="ts">
	import { BaseClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import RefreshButton from '#lib/components/RefreshButton.svelte'
	import { useRetryUntilRead } from '#lib/components/retry-until-read.svelte.js'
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

	// The properties do not change while the base runs, so they are read once.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })
	useRetryUntilRead(propertiesQuery)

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
	{#snippet actions()}
		<RefreshButton
			label="Refresh properties"
			queries={[propertiesQuery]}
		/>
	{/snippet}
	<div class="flex flex-col gap-1">
		{#each rows as row (row.label)}
			<ReadoutRow
				label={row.label}
				value={row.value}
				suffix="m"
			/>
		{/each}
	</div>
</ApiSection>
