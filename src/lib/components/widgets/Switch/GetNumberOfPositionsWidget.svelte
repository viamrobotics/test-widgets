<!--
@component
Shows how many positions the switch has and each position's label, using `getNumberOfPositions`. It only reads, so it joins no conflict group and stays live while a pick is in flight. The count does not change on its own, so it reads once.
-->
<script lang="ts">
	import { SwitchClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		SwitchClient,
		() => partID,
		() => resourceName
	)

	const numberOfPositionsQuery = createResourceQuery(client, 'getNumberOfPositions')

	const positionCount = $derived(numberOfPositionsQuery.data?.[0])
	const positionLabels = $derived(numberOfPositionsQuery.data?.[1] ?? [])
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetNumberOfPositions"
	api={ResourceTriplets.Switch}
	queries={[numberOfPositionsQuery]}
>
	<div class="field-grid gap-y-2">
		<ReadoutRow
			label="Positions"
			value={positionCount?.toString()}
		/>
		{#each positionLabels as positionLabel, index (index)}
			<ReadoutRow
				label={String(index)}
				value={positionLabel}
			/>
		{/each}
	</div>
</ApiSection>
