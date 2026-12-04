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
	method="GetNumberOfPositions"
	api={ResourceTriplets.Switch}
	class="grow flex-col gap-2"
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
