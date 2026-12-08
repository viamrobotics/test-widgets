<!--
@component
Shows what the arm supports, read with `getProperties`, such as manual mode and Cartesian commands. It joins no conflict group and is a query, so it stays live while a move is in flight. It polls, and the refresh controls pause it or read once.
-->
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

	function yesNo(supported: boolean | undefined) {
		if (supported === undefined) return undefined
		return supported ? 'Yes' : 'No'
	}

	const rows = $derived([
		{ label: 'Manual mode', text: yesNo(query.data?.supportManualMode) },
		{ label: 'Cartesian commands', text: yesNo(query.data?.supportCartesianCommands) },
	])
</script>

<ApiSection
	class="min-w-0 grow flex-col gap-2"
	method="GetProperties"
	api={ResourceTriplets.Arm}
	queries={[query]}
>
	<div
		aria-label="Properties"
		class="flex flex-col gap-1"
		role="group"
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
