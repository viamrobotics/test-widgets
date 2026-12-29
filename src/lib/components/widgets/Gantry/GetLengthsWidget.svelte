<!--
@component
Shows the length of each axis in millimeters, with `getLengths`. The lengths do not change while the gantry moves, so it reads them once. It is a read, so it joins no conflict group. It takes no config props.
-->
<script lang="ts">
	import { GantryClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		GantryClient,
		() => partID,
		() => resourceName
	)

	// The axis lengths do not change while the gantry moves, so they are read once.
	const lengthsQuery = createResourceQuery(client, 'getLengths', { refetchInterval: false })

	// The row count comes with the reply, so one empty row holds the place until then.
	const rows = $derived(lengthsQuery.data?.length ? lengthsQuery.data : [undefined])
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetLengths"
	api={ResourceTriplets.Gantry}
	queries={[lengthsQuery]}
>
	<div
		aria-label="Axis lengths"
		class="flex min-w-0 flex-col gap-1"
		role="group"
	>
		{#each rows as length, index (index)}
			<ReadoutRow
				label="Axis {index}"
				value={length === undefined ? undefined : formatNumeric(length)}
				suffix="mm"
			/>
		{/each}
	</div>
</ApiSection>
