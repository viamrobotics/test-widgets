<script lang="ts">
	import { ArmClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		ArmClient,
		() => partID,
		() => resourceName
	)

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'arm/getProperties'
	)

	const query = createResourceQuery(client, 'getProperties', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const yesNo = (supported: boolean | undefined) => {
		if (supported === undefined) return undefined
		return supported ? 'Yes' : 'No'
	}

	const rows = $derived([
		{ label: 'Manual mode', text: yesNo(query.data?.supportManualMode) },
		{ label: 'Cartesian commands', text: yesNo(query.data?.supportCartesianCommands) },
	])
</script>

<ApiSection
	method="GetProperties"
	api={ResourceTriplets.Arm}
	queries={[query]}
	class="min-w-0 grow flex-col gap-2"
>
	<div
		role="group"
		aria-label="Properties"
		class="flex flex-col gap-1"
	>
		{#each rows as row (row.label)}
			<ReadoutRow
				label={row.label}
				value={row.text}
			/>
		{/each}
	</div>
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[query]}
		/>
	</div>
</ApiSection>
